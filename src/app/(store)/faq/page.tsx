import Link from "next/link";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Accordion } from "@/components/ui/Accordion";
import { BRAND } from "@/config/brand";
import { getFreeShippingThreshold } from "@/lib/settings";
import { getShippingRates } from "@/lib/shipping-rates";
import { INDIAN_STATES_AND_UTS } from "@/data/states";
import {
  CANCELLATION_WINDOW,
  DELIVERY_TIME,
  DISPATCH_TIME,
  REPORT_WINDOW,
  shippingFeeSentence,
} from "@/data/policies";

export const metadata = { title: "FAQ" };

// Shipping answers depend on the free-shipping amount set in the admin panel
// Built once and reused for 5 minutes (saving shipping charges or settings in admin refreshes it sooner)
export const revalidate = 300;

export default async function FAQPage() {
  const freeShippingThreshold = await getFreeShippingThreshold();
  const shippingRates = await getShippingRates();

  const faqs = [
    {
      title: "Is the jewelry anti-tarnish?",
      content:
        "Yes, our jewelry is designed to be highly resistant to tarnishing. We use high-quality materials like 18K gold plating over stainless steel to ensure a long-lasting shine.",
    },
    {
      title: "Is it water resistant?",
      content:
        "Yes, you can safely wear our pieces while washing your hands or showering. However, we advise avoiding prolonged exposure to chlorinated pools or ocean water.",
    },
    {
      title: "Is it suitable for sensitive skin?",
      content:
        "Our jewelry is hypoallergenic and made to be comfortable for sensitive skin. If you know you react to certain metals, please check the material listed on the product page before ordering.",
    },
    {
      title: "How long does shipping take?",
      content: `Orders are dispatched within ${DISPATCH_TIME} of being confirmed, and delivery usually takes ${DELIVERY_TIME} after dispatch, depending on your location.`,
    },
    {
      title: "How much is shipping?",
      content: shippingFeeSentence(freeShippingThreshold, shippingRates, INDIAN_STATES_AND_UTS),
    },
    {
      title: "What is the Vault?",
      content:
        "Choose “Add to Vault” instead of shipping to pay for a piece now and keep it safe with us. You can add more pieces whenever you like. When you want them, open My Vault, select the items and request delivery: you pay the delivery charge for your state just once, however many pieces you ship together. You can also message us and we will arrange the delivery for you.",
    },
    {
      title: "How can I track my order?",
      content:
        "We email you when your order ships, with your tracking code and the steps to track it on the courier's website, or a tracking link you can open directly. You can also see your tracking number and order status anytime from My Orders in your account.",
    },
    {
      title: "Do you offer Cash on Delivery (COD)?",
      content:
        "No. We accept prepaid orders only. You can pay online at checkout with cards, UPI, net banking or wallets. When you place an order, we hold your items for a few minutes while you complete the payment.",
    },
    {
      title: "Can I return or exchange my order?",
      content:
        "No. Because jewelry is hygiene-sensitive, we do not accept returns or exchanges, and we do not offer refunds on change of mind. All sales are final, so please review your order carefully before paying.",
    },
    {
      title: "What if I receive a damaged, defective or wrong item?",
      content: `We will arrange a replacement. Please contact us within ${REPORT_WINDOW} of delivery with your order number, photos, and a complete uncut unboxing video. See the Return & Refund Policy for full details.`,
    },
    {
      title: "Can I cancel my order?",
      content: `Yes, within ${CANCELLATION_WINDOW} of placing it, as long as it has not shipped. Contact us as soon as possible. Once an order has shipped it cannot be cancelled.`,
    },
  ];

  return (
    <div className="container mx-auto px-4 md:px-8 py-8 md:py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "FAQ" }]} />

      <div className="max-w-3xl mx-auto">
        <h1 className="font-serif text-3xl md:text-5xl font-medium mb-8 md:mb-12 text-center">
          Frequently Asked Questions
        </h1>

        <div className="bg-white p-4 sm:p-8">
          <Accordion items={faqs} />
        </div>

        <div className="mt-12 text-center text-gray-600 space-y-2">
          <p>Still have questions?</p>
          <Link href="/contact" className="text-brand-charcoal font-medium hover:text-brand-gold underline inline-block">
            Contact Support
          </Link>
          <p className="text-sm">
            or call / WhatsApp {BRAND.contact.phone} · {BRAND.businessHours}
          </p>
        </div>
      </div>
    </div>
  );
}
