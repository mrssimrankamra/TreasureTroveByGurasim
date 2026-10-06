import { PolicyLayout, PolicySection, PolicyList } from "@/components/ui/PolicyLayout";
import { BRAND } from "@/config/brand";
import {
  REPORT_WINDOW,
  REPLACEMENT_DISPATCH_TIME,
  CANCELLATION_WINDOW,
} from "@/data/policies";

export const metadata = { title: "Return & Refund Policy" };

export default function RefundPolicyPage() {
  return (
    <PolicyLayout title="Return & Refund Policy" breadcrumb="Return & Refund Policy" lastUpdated="6 October 2026">
      <p>
        At Treasure Trove by Gurasim, every piece is crafted and packed with care. As a small business that values
        quality and hygiene, <strong>we do not accept returns or exchanges, and we do not offer refunds on change of
        mind. All sales are final.</strong> Please review your order carefully before you pay.
      </p>

      <PolicySection title="Replacements">
        <p>The only exception is a replacement, which we arrange when:</p>
        <PolicyList>
          <li>You received the wrong item,</li>
          <li>The product arrived defective, or</li>
          <li>The parcel was damaged in transit.</li>
        </PolicyList>
        <p>
          Replacements are not offered for reasons such as size or style preference, colour differences caused by
          lighting or screen settings, or normal wear after use.
        </p>
      </PolicySection>

      <PolicySection title="How to Report a Problem">
        <p>
          Please contact us within <strong>{REPORT_WINDOW} of delivery</strong> and share:
        </p>
        <PolicyList>
          <li>Your order number and the email used for the order,</li>
          <li>Clear photos of the item and the parcel, and</li>
          <li>
            A complete, uncut unboxing video from start to end that clearly shows the outer and inner labels. This lets
            us assess the issue properly and raise a claim with our courier partner.
          </li>
        </PolicyList>
        <p className="font-medium">
          Requests received after {REPORT_WINDOW} of delivery, or without the unboxing video, may not be eligible.
        </p>
      </PolicySection>

      <PolicySection title="Review and Dispatch">
        <p>
          We review every request and reply by email or message. If it is approved, a replacement is dispatched within{" "}
          {REPLACEMENT_DISPATCH_TIME} at no extra cost to you. We may decline a request that does not meet the
          conditions above.
        </p>
      </PolicySection>

      <PolicySection title="Order Cancellation and Payment Issues">
        <PolicyList>
          <li>
            You can cancel an order within {CANCELLATION_WINDOW} of placing it, as long as it has not been shipped. Contact
            us as soon as possible. Once an order is shipped it cannot be cancelled.
          </li>
          <li>
            If you paid online and the order is cancelled before dispatch, the amount is refunded to the original payment
            method, usually within 5–7 business days.
          </li>
          <li>
            If money was debited but your order was not confirmed (for example, a failed or duplicate payment), the
            amount is returned to the original payment method, usually within 5–7 business days. Contact us if you do not
            see it by then.
          </li>
        </PolicyList>
      </PolicySection>

      <PolicySection title="Contact Us">
        <p>
          <strong>Email:</strong>{" "}
          <a href={`mailto:${BRAND.contact.email}`} className="text-brand-gold hover:underline break-all">
            {BRAND.contact.email}
          </a>
          <br />
          <strong>Phone / WhatsApp:</strong>{" "}
          <a href="https://wa.me/919253102639" target="_blank" rel="noopener noreferrer" className="text-brand-gold hover:underline">
            {BRAND.contact.phone}
          </a>
          <br />
          <strong>Instagram:</strong>{" "}
          <a
            href={`https://instagram.com/${BRAND.social.instagram}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-gold hover:underline"
          >
            @{BRAND.social.instagram}
          </a>
          <br />
          <strong>Hours:</strong> {BRAND.businessHours}
        </p>
      </PolicySection>

      <p className="text-sm text-gray-500">
        We may update this policy from time to time. The version on this page is the one that applies to your order.
      </p>
    </PolicyLayout>
  );
}
