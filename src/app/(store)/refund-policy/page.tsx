import { Breadcrumb } from "@/components/ui/Breadcrumb";

export default function RefundPolicyPage() {
  return (
    <div className="container mx-auto px-4 md:px-8 py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Return & Refund Policy" }]} />
      
      <div className="max-w-4xl mx-auto mt-8">
        <h1 className="font-serif text-4xl md:text-5xl font-medium mb-12 text-brand-charcoal text-center">
          Return and Refund Policy
        </h1>
        
        <div className="prose prose-lg mx-auto text-gray-700 leading-relaxed max-w-3xl">
          <p className="mb-8">
            At TreasureTroveByGurasim, every piece is crafted and packaged with the utmost care. As a small business dedicated to quality and hygiene, we do not accept returns or offer refunds, and all sales are considered final.
            <br /><br />
            We kindly encourage you to review your order carefully before completing your purchase.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">Replacements</h2>
          <p className="mb-4">A replacement will only be provided under the following conditions:</p>
          <ul className="list-disc pl-6 mb-8 space-y-2">
            <li>An incorrect item was received</li>
            <li>The product arrived defective</li>
            <li>The parcel was damaged during transit</li>
          </ul>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">Replacement Process</h2>
          <p className="mb-8">
            To process a replacement, customers are required to share a complete, uncut unboxing video from start to end, clearly showing all outer and inner labels. This video helps us assess the concern accurately and support any claims with our shipping partners.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">Reporting a Concern</h2>
          <p className="mb-4">
            If you receive a defective, damaged, or incorrect item, please DM us on Instagram within 24 hours of delivery, along with:
          </p>
          <ul className="list-disc pl-6 mb-4 space-y-2">
            <li>Your order details, and</li>
            <li>The unboxing video</li>
          </ul>
          <p className="mb-8 font-medium">
            Requests received after 24 hours of delivery may not be eligible for assistance.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">Approval and Dispatch</h2>
          <p className="mb-8">
            Once your concern is reviewed and approved, a replacement will be arranged and dispatched within 7 working days.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">Right to Decline Requests</h2>
          <p className="mb-8">
            TreasureTroveByGurasim reserves the right to decline any replacement request that does not meet the above requirements.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">Contact Us</h2>
          <p className="mb-8">
            For support or any replacement-related queries:<br />
            <strong>Email:</strong> <a href="mailto:support@treasuretrovebygurasim.in" className="text-brand-gold hover:underline">support@treasuretrovebygurasim.in</a><br />
            <strong>Instagram:</strong> <a href="https://instagram.com/treasuretrovebygurasim" target="_blank" rel="noopener noreferrer" className="text-brand-gold hover:underline">@TreasureTroveByGurasim</a><br />
            <strong>Website:</strong> <a href="https://treasuretrovebygurasim.in" target="_blank" rel="noopener noreferrer" className="text-brand-gold hover:underline">https://treasuretrovebygurasim.in</a>
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">Disclaimer</h2>
          <p className="mb-12 text-sm text-gray-500">
            This policy is designed to maintain fairness and product hygiene. TreasureTroveByGurasim reserves the right to update or modify this Return & Refund Policy at any time without prior notice.
          </p>
        </div>
      </div>
    </div>
  );
}
