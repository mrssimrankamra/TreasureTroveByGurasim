import Link from "next/link";
import { PolicyLayout, PolicySection, PolicyList } from "@/components/ui/PolicyLayout";
import { BRAND } from "@/config/brand";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPolicyPage() {
  return (
    <PolicyLayout title="Privacy Policy" breadcrumb="Privacy Policy" lastUpdated="6 October 2026">
      <p>
        Treasure Trove by Gurasim (&ldquo;we&rdquo;, &ldquo;us&rdquo;) respects your privacy. This policy explains what
        personal information we collect when you use our website, why we collect it, and the choices you have.
      </p>

      <PolicySection title="Information We Collect">
        <PolicyList>
          <li>
            <strong>Account details:</strong> your name, email address, phone number and password (stored in a
            scrambled, hashed form, never in plain text).
          </li>
          <li>
            <strong>Order details:</strong> items ordered, delivery name, address, PIN code and phone number, order
            amount, and payment method and status.
          </li>
          <li>
            <strong>Saved items and reviews:</strong> your wishlist, saved addresses and any product reviews you write.
          </li>
          <li>
            <strong>Messages:</strong> what you send us through the contact form, email, WhatsApp or Instagram.
          </li>
        </PolicyList>
        <p>
          We do not collect or store your card, UPI or bank details. Online payments are handled directly by our payment
          partner, Razorpay, and we only receive the payment reference and status.
        </p>
      </PolicySection>

      <PolicySection title="How We Use Your Information">
        <PolicyList>
          <li>To create and manage your account and verify your email with one-time codes.</li>
          <li>To process, deliver and support your orders, and to email you order confirmations and shipping updates.</li>
          <li>To respond to your questions and any replacement requests.</li>
          <li>To prevent fraud and keep the website secure.</li>
          <li>To meet legal, tax and accounting requirements.</li>
        </PolicyList>
        <p>We do not sell your personal information.</p>
      </PolicySection>

      <PolicySection title="Who We Share It With">
        <p>We share only what is needed to run the store, with:</p>
        <PolicyList>
          <li>Courier partners, to deliver your order (your name, address and phone number).</li>
          <li>Razorpay, to process online payments.</li>
          <li>Service providers that host our website, store our data and send our emails, under appropriate safeguards.</li>
          <li>Authorities, where we are legally required to do so.</li>
        </PolicyList>
      </PolicySection>

      <PolicySection title="Cookies and Local Storage">
        <p>
          We use a secure session cookie to keep you logged in, and your browser&rsquo;s local storage to remember your bag
          and wishlist on your device. We do not use advertising or third-party tracking cookies.
        </p>
      </PolicySection>

      <PolicySection title="How Long We Keep It">
        <p>
          We keep your information for as long as your account is active and as needed for orders, support, and legal and
          accounting obligations.
        </p>
      </PolicySection>

      <PolicySection title="Security">
        <p>
          We use secure (HTTPS) connections, hashed passwords and a trusted payment gateway. No online service can be
          guaranteed to be 100% secure, so please choose a strong password and keep it private.
        </p>
      </PolicySection>

      <PolicySection title="Your Choices">
        <p>
          You can view and update your name, phone number and saved addresses in{" "}
          <Link href="/account" className="text-brand-gold hover:underline">My Account</Link>. To access, correct or
          delete your personal information, or to ask us to stop sending order emails, contact us using the details below.
          Some information (such as order and tax records) may need to be kept as required by law.
        </p>
      </PolicySection>

      <PolicySection title="Children">
        <p>
          Our website is intended for adults. If you are under 18, please use it only with a parent or guardian.
        </p>
      </PolicySection>

      <PolicySection title="Changes to This Policy">
        <p>We may update this policy from time to time. The latest version is always on this page.</p>
      </PolicySection>

      <PolicySection title="Contact Us">
        <p>
          <strong>Treasure Trove by Gurasim</strong>, Sirsa, India
          <br />
          <strong>Email:</strong>{" "}
          <a href={`mailto:${BRAND.contact.email}`} className="text-brand-gold hover:underline break-all">
            {BRAND.contact.email}
          </a>
          <br />
          <strong>Phone / WhatsApp:</strong> {BRAND.contact.phone}
        </p>
      </PolicySection>
    </PolicyLayout>
  );
}
