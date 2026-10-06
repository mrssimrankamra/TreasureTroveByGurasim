import Link from "next/link";
import { PolicyLayout, PolicySection, PolicyList } from "@/components/ui/PolicyLayout";
import { BRAND } from "@/config/brand";
import { getFreeShippingThreshold } from "@/lib/settings";
import {
  DELIVERY_TIME,
  DISPATCH_TIME,
  NO_RETURNS_SUMMARY,
  shippingFeeSentence,
} from "@/data/policies";

export const metadata = { title: "Shipping Policy" };

// Reads the free-shipping amount set in the admin panel, so it must not be cached at build time
export const dynamic = "force-dynamic";

export default async function ShippingPolicyPage() {
  const freeShippingThreshold = await getFreeShippingThreshold();

  return (
    <PolicyLayout title="Shipping Policy" breadcrumb="Shipping Policy" lastUpdated="6 October 2026">
      <p>
        We ship across India through trusted courier partners. Here is everything you need to know about how and when
        your order reaches you.
      </p>

      <PolicySection title="Shipping Charges">
        <p>{shippingFeeSentence(freeShippingThreshold)}</p>
        <p>The exact shipping amount is always shown in your bag and at checkout before you pay.</p>
      </PolicySection>

      <PolicySection title="Processing and Delivery Time">
        <PolicyList>
          <li>Orders are processed and handed to the courier within {DISPATCH_TIME} of being confirmed.</li>
          <li>Delivery usually takes {DELIVERY_TIME} after dispatch, depending on your location.</li>
          <li>
            Delivery times are estimates. Delays caused by weather, courier issues, public holidays or other events outside
            our control are not within our power to prevent.
          </li>
        </PolicyList>
      </PolicySection>

      <PolicySection title="Order Tracking">
        <p>
          When your order ships, we email you to let you know, with a tracking link when one is available. You can also
          follow your order status any time from <Link href="/account/orders" className="text-brand-gold hover:underline">My Orders</Link>.
        </p>
      </PolicySection>

      <PolicySection title="Payment Options">
        <p>
          You can pay online (cards, UPI, net banking and wallets, processed securely by Razorpay) or choose Cash on
          Delivery at checkout. Online orders are dispatched once the payment is confirmed.
        </p>
      </PolicySection>

      <PolicySection title="Delivery Address">
        <p>
          Please double-check your name, full address, PIN code and phone number before placing your order. We cannot be
          held responsible for delays or failed deliveries caused by an incorrect or incomplete address.
        </p>
      </PolicySection>

      <PolicySection title="Damaged or Wrong Item">
        <p>{NO_RETURNS_SUMMARY}</p>
        <p>
          Read the full{" "}
          <Link href="/refund-policy" className="text-brand-gold hover:underline">
            Return &amp; Refund Policy
          </Link>
          .
        </p>
      </PolicySection>

      <PolicySection title="Need Help?">
        <p>
          Write to us at{" "}
          <a href={`mailto:${BRAND.contact.email}`} className="text-brand-gold hover:underline break-all">
            {BRAND.contact.email}
          </a>{" "}
          or call/WhatsApp {BRAND.contact.phone} ({BRAND.businessHours}).
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
