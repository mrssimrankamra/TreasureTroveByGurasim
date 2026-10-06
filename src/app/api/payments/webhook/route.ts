import { NextRequest, NextResponse, after } from 'next/server';
import prisma from '@/lib/db';
import { verifyWebhookSignature } from '@/lib/razorpay';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-razorpay-signature') || '';

    // Verify webhook signature
    const isValid = verifyWebhookSignature(rawBody, signature);
    if (!isValid) {
      console.error('Invalid webhook signature');
      return NextResponse.json(
        { error: 'Invalid signature' },
        { status: 400 }
      );
    }

    const eventId = request.headers.get('x-razorpay-event-id');
    if (eventId) {
      const existingEvent = await prisma.webhookEvent.findUnique({
        where: { eventId }
      });
      if (existingEvent) {
        return NextResponse.json({ status: 'already_processed' });
      }
    }

    const event = JSON.parse(rawBody);
    const eventType = event.event;
    console.log(`[Razorpay Webhook] Processing ${eventType}, eventId: ${eventId}`);

    let transactionCompleted = false;

    switch (eventType) {
      case 'payment.captured': {
        const payment = event.payload.payment.entity;
        const razorpayOrderId = payment.order_id;

        const paymentRecord = await prisma.payment.findUnique({
          where: { razorpayOrderId },
        });

        if (paymentRecord && paymentRecord.status !== 'CAPTURED') {
          // Verify amount matches
          if (payment.amount !== paymentRecord.amountPaise || payment.currency !== paymentRecord.currency) {
            console.error('Webhook payment amount or currency mismatch', {
              webhookAmount: payment.amount,
              dbAmount: paymentRecord.amountPaise
            });
            return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 });
          }

          const capturedNow = await prisma.$transaction(async (tx) => {
            // Update payment with concurrency guard
            const updateResult = await tx.payment.updateMany({
              where: { 
                id: paymentRecord.id,
                status: { not: 'CAPTURED' }
              },
              data: {
                status: 'CAPTURED',
                razorpayPaymentId: payment.id,
                method: payment.method || 'online',
                capturedAt: new Date(),
              },
            });

            if (updateResult.count === 0) {
              return false; // Already captured concurrently
            }

            // Update order
            await tx.order.update({
              where: { id: paymentRecord.orderId },
              data: { status: 'CONFIRMED' },
            });

            // Decrement stock
            const orderItems = await tx.orderItem.findMany({
              where: { orderId: paymentRecord.orderId },
            });

            for (const item of orderItems) {
              await tx.product.update({
                where: { id: item.productId },
                data: { stock: { decrement: item.quantity } },
              });
              if (item.variantId) {
                await tx.productVariant.update({
                  where: { id: item.variantId },
                  data: { stock: { decrement: item.quantity } },
                });
              }
            }

            // Record WebhookEvent
            if (eventId) {
              await tx.webhookEvent.create({
                data: { eventId, eventType, payload: event },
              });
            }
            return true;
          }, { maxWait: 10000, timeout: 30000 });

          transactionCompleted = true;

          // Send confirmation email (fire-and-forget)
          try {
            const confirmedOrder = await prisma.order.findUnique({
              where: { id: paymentRecord.orderId },
              include: { items: true, payment: true },
            });

            if (capturedNow && confirmedOrder && confirmedOrder.customerEmail) {
              const { sendOrderConfirmationEmail } = await import('@/lib/email');
              after(() => sendOrderConfirmationEmail(confirmedOrder.customerEmail, {
                orderNumber: confirmedOrder.orderNumber,
                customerName: confirmedOrder.customerName,
                items: confirmedOrder.items.map((item: any) => ({
                  name: item.name,
                  quantity: item.quantity,
                  price: item.price,
                  variantName: item.variantName,
                })),
                subtotal: confirmedOrder.subtotal,
                discount: confirmedOrder.discount,
                shipping: confirmedOrder.shipping,
                total: confirmedOrder.total,
                shippingAddress: confirmedOrder.shippingAddress,
                paymentMethod: 'online',
              }).catch(console.error));
            }
          } catch (emailError) {
            console.error('Failed to send confirmation email:', emailError);
          }
        }
        break;
      }

      case 'payment.failed': {
        const payment = event.payload.payment.entity;
        const razorpayOrderId = payment.order_id;

        const paymentRecord = await prisma.payment.findUnique({
          where: { razorpayOrderId },
        });

        if (paymentRecord) {
          await prisma.$transaction(async (tx) => {
            const updateResult = await tx.payment.updateMany({
              where: { 
                id: paymentRecord.id,
                status: { notIn: ['CAPTURED', 'REFUNDED', 'PARTIALLY_REFUNDED'] }
              },
              data: {
                status: 'FAILED',
                failedAt: new Date(),
                failureReason: payment.error_description || payment.error_reason || 'Payment failed',
              },
            });

            if (updateResult.count > 0 && eventId) {
              await tx.webhookEvent.create({
                data: { eventId, eventType, payload: event },
              });
              transactionCompleted = true;
            }
          });
        }
        break;
      }

      case 'refund.processed':
      case 'refund.created': {
        const refund = event.payload.refund.entity;
        
        const paymentRecord = await prisma.payment.findFirst({
          where: {
            OR: [
              { razorpayPaymentId: refund.payment_id },
              { razorpayOrderId: refund.payment_id } // Fallback in case they pass order_id in place of payment_id
            ]
          }
        });

        if (paymentRecord) {
          const refundAmountINR = Math.round(refund.amount / 100);

          await prisma.$transaction(async (tx) => {
            // Create Refund record
            await tx.refund.create({
              data: {
                paymentId: paymentRecord.id,
                razorpayRefundId: refund.id,
                amount: refundAmountINR,
                status: 'PROCESSED',
              },
            });

            const newRefundedAmount = paymentRecord.refundedAmount + refundAmountINR;
            const isFullyRefunded = newRefundedAmount >= paymentRecord.amount;

            // Update payment
            await tx.payment.update({
              where: { id: paymentRecord.id },
              data: {
                refundedAmount: newRefundedAmount,
                status: isFullyRefunded ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
              },
            });

            // Update order status if fully refunded
            if (isFullyRefunded) {
              await tx.order.update({
                where: { id: paymentRecord.orderId },
                data: { status: 'REFUNDED' },
              });
            }

            if (eventId) {
              await tx.webhookEvent.create({
                data: { eventId, eventType, payload: event },
              });
            }
          });
          transactionCompleted = true;
        }
        break;
      }
    }

    // For unhandled events or early skips, still record the event
    if (eventId && !transactionCompleted) {
      await prisma.webhookEvent.create({
        data: {
          eventId,
          eventType,
          payload: event,
        },
      });
    }

    // Always return 200 for successfully verified webhooks
    return NextResponse.json({ status: 'ok' });

  } catch (error) {
    console.error('Webhook error:', error);
    // Return 500 only on genuine processing failures so Razorpay retries
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
