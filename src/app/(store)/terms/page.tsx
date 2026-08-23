import { Breadcrumb } from "@/components/ui/Breadcrumb";
import Link from "next/link";

export default function TermsPage() {
  return (
    <div className="container mx-auto px-4 md:px-8 py-12">
      <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Terms & Conditions" }]} />
      
      <div className="max-w-4xl mx-auto mt-8">
        <h1 className="font-serif text-4xl md:text-5xl font-medium mb-12 text-brand-charcoal text-center">
          Terms and Conditions
        </h1>
        
        <div className="prose prose-lg mx-auto text-gray-700 leading-relaxed max-w-3xl">
          <p className="mb-8">
            Welcome to Treasure Trove by Gurasim. By accessing or purchasing from our website <a href="https://treasuretrovebygurasim.in" className="text-brand-gold hover:underline">https://treasuretrovebygurasim.in</a>, you agree to comply with and be bound by the following Terms and Conditions. Please read them carefully before using our website or making a purchase.
            <br /><br />
            If you do not agree with these Terms, please refrain from using our services.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">1. General Information</h2>
          <p className="mb-8">
            Treasure Trove by Gurasim is an online store offering anti-tarnish jewelry designed to bring luxury, elegance, and longevity to your accessory collection. These Terms govern your use of our website, including all purchases, product browsing, and any interaction with our digital content.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">2. Eligibility</h2>
          <p className="mb-4">By using this Site, you confirm that:</p>
          <ul className="list-disc pl-6 mb-8 space-y-2">
            <li>You are at least 18 years of age, or using the Site under the supervision of a parent or guardian.</li>
            <li>You possess the legal authority to enter into a binding agreement.</li>
            <li>You will provide accurate and complete information during checkout or account creation.</li>
          </ul>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">3. Products and Pricing</h2>
          <ul className="list-disc pl-6 mb-8 space-y-2">
            <li>All our jewelry items are crafted and curated with high-quality, anti-tarnish materials.</li>
            <li>Prices are subject to change without notice.</li>
            <li>We reserve the right to modify or discontinue any product without prior notice.</li>
            <li>Product images are for representation purposes only; actual colors may vary slightly due to lighting or screen settings.</li>
            <li>All prices are in Indian Rupees (INR) and inclusive of applicable taxes, unless stated otherwise.</li>
          </ul>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">4. Orders and Payments</h2>
          <ul className="list-disc pl-6 mb-8 space-y-2">
            <li>Orders can be placed through our secure website checkout.</li>
            <li>We accept major payment methods including Credit/Debit Cards, UPI, Net Banking, and Wallets.</li>
            <li>Once an order is confirmed, it cannot be modified or canceled after 12 hours of placement.</li>
            <li>All payments must be completed before dispatch.</li>
          </ul>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">5. Shipping and Delivery</h2>
          <ul className="list-disc pl-6 mb-8 space-y-2">
            <li>We deliver across India through trusted courier partners.</li>
            <li>Standard delivery timelines range from 5 to 10 business days, depending on your location.</li>
            <li>Shipping delays due to unforeseen circumstances (e.g., weather, courier issues, or holidays) are beyond our control.</li>
            <li>You will receive a tracking link once your order has been shipped.</li>
          </ul>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">6. Returns, Exchanges, and Refunds</h2>
          <p className="mb-4">
            Your satisfaction is our priority. However, due to the nature of our products, we do not accept returns or exchanges unless you receive a damaged, defective, or incorrect item.
          </p>
          <p className="mb-4">In such cases:</p>
          <ul className="list-disc pl-6 mb-4 space-y-2">
            <li>Please notify us at <a href="mailto:support@treasuretrovebygurasim.in" className="text-brand-gold hover:underline">support@treasuretrovebygurasim.in</a> within 48 hours of delivery.</li>
            <li>Attach unboxing video/images for verification.</li>
            <li>Once approved, we will offer a replacement or store credit.</li>
          </ul>
          <p className="mb-8 font-medium">
            Note: We do not offer cash refunds. Store credits are valid for 6 months from issuance.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">7. Care and Maintenance</h2>
          <p className="mb-4">
            All jewelry pieces are designed with anti-tarnish coatings; however, proper care extends their lifespan. We recommend:
          </p>
          <ul className="list-disc pl-6 mb-4 space-y-2">
            <li>Avoiding direct contact with perfumes, lotions, and water.</li>
            <li>Storing pieces in the provided anti-tarnish pouch or box.</li>
            <li>Cleaning gently with a soft cloth when needed.</li>
          </ul>
          <p className="mb-8">
            Treasure Trove by Gurasim will not be responsible for tarnishing or damage caused by improper usage or storage.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">8. Intellectual Property</h2>
          <p className="mb-8">
            All content on this Site—including logos, product images, descriptions, brand names, designs, and graphics—is the property of Treasure Trove by Gurasim and is protected by copyright and trademark laws. You may not reproduce, distribute, or use any part of our content without written consent.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">9. Limitation of Liability</h2>
          <p className="mb-4">Treasure Trove by Gurasim will not be liable for:</p>
          <ul className="list-disc pl-6 mb-8 space-y-2">
            <li>Any indirect, incidental, or consequential damages arising from your use of our Site or products.</li>
            <li>Any allergic reactions, discoloration, or damage due to improper handling.</li>
            <li>Any losses caused by unauthorized access to your personal data, except in cases of proven negligence on our part.</li>
          </ul>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">10. Privacy Policy</h2>
          <p className="mb-8">
            Your privacy is important to us. All personal data shared on this website is handled in accordance with our Privacy Policy. We use secure payment gateways and encryption to ensure a safe shopping experience.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">11. Governing Law</h2>
          <p className="mb-8">
            These Terms are governed by and construed in accordance with the laws of India. Any disputes arising under or in connection with these Terms shall fall under the exclusive jurisdiction of the courts in Sirsa, Haryana, India.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">12. Changes to These Terms</h2>
          <p className="mb-8">
            We reserve the right to update or modify these Terms at any time without prior notice. The latest version will always be available on this page.
          </p>

          <h2 className="font-serif text-2xl text-brand-charcoal mt-10 mb-4">13. Contact Us</h2>
          <p className="mb-12">
            For any queries, concerns, or feedback, please contact:<br />
            <strong>Treasure Trove by Gurasim</strong><br />
            Sirsa, India<br />
            <strong>Email:</strong> <a href="mailto:support@treasuretrovebygurasim.in" className="text-brand-gold hover:underline">support@treasuretrovebygurasim.in</a><br />
            <strong>Website:</strong> <a href="https://treasuretrovebygurasim.in" target="_blank" rel="noopener noreferrer" className="text-brand-gold hover:underline">https://treasuretrovebygurasim.in</a>
          </p>
        </div>
      </div>
    </div>
  );
}
