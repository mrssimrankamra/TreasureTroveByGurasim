import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { verifyPaymentSignature } from '@/lib/razorpay';

export async function POST(request: NextRequest) {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      orderId,
    } = await request.json();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { success: false, error: 'Missing payment details' },
        { status: 400 }
      );
    }

    // Verify signature
    const isValid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Payment verification failed — invalid signature' },
        { status: 400 }
      );
    }

    // Update payment and order status, decrement stock in a transaction
    await prisma.$transaction(async (tx) => {
      // Update payment record
      await tx.payment.updateMany({
        where: { transactionId: razorpay_order_id },
        data: {
          status: 'COMPLETED',
          method: 'online',
        },
      });

      // Update order status and decrement stock
      if (orderId) {
        await tx.order.update({
          where: { id: orderId },
          data: { status: 'CONFIRMED' },
        });

        // Decrement stock now that payment is confirmed
        const orderItems = await tx.orderItem.findMany({
          where: { orderId },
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
      }
    }, {
      maxWait: 10000,
      timeout: 30000,
    });

    // Send order confirmation email after successful payment
    if (orderId) {
      try {
        const confirmedOrder = await prisma.order.findUnique({
          where: { id: orderId },
          include: { items: true, payment: true },
        });

        if (confirmedOrder && confirmedOrder.customerEmail) {
          const { sendOrderConfirmationEmail } = await import('@/lib/email');
          sendOrderConfirmationEmail(confirmedOrder.customerEmail, {
            orderNumber: confirmedOrder.orderNumber,
            customerName: confirmedOrder.customerName,
            items: confirmedOrder.items.map(item => ({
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
          }).catch(console.error);
        }
      } catch (emailError) {
        console.error('Failed to send confirmation email:', emailError);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Payment verified and order confirmed',
    });
  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json(
      { success: false, error: 'Payment verification failed' },
      { status: 500 }
    );
  }
}
