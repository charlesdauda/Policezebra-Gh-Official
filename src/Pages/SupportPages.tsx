import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader";

const SUPPORT_EMAIL = "policezebrastore@gmail.com";

const faqs = [
  {
    question: "How do I place an order?",
    answer:
      "Choose your items and available options, add them to your cart, then follow checkout to provide your delivery details and complete payment.",
  },
  {
    question: "Which payment methods can I use?",
    answer:
      "The payment methods available for your order will be shown during checkout.",
  },
  {
    question: "How can I check delivery information?",
    answer:
      "Available delivery options and any applicable charges are shown during checkout. See our shipping policy for more information.",
    link: { label: "Shipping policy", to: "/shipping-policy" },
  },
  {
    question: "Can I return an item or request a refund?",
    answer:
      "Please review our refund policy and contact us with your order details so we can help.",
    link: { label: "Refund policy", to: "/refund-policy" },
  },
  {
    question: "Can I change or cancel my order?",
    answer:
      "Contact us as soon as possible with your order number. Changes or cancellations may not be possible once an order has been prepared or dispatched.",
    link: { label: "Cancellation policy", to: "/cancellation-policy" },
  },
  {
    question: "How can I contact Police Zebra?",
    answer:
      "Email policezebrastore@gmail.com or call/WhatsApp +233 55 985 7144.",
  },
];

type PolicyKey = "terms" | "refund" | "shipping" | "cancellation";

const policies: Record<
  PolicyKey,
  {
    title: string;
    description: string;
    sections: { heading: string; paragraphs: string[] }[];
  }
> = {
  terms: {
    title: "Terms of Service",
    description: "Please read these terms before using our store.",
    sections: [
      {
        heading: "Orders and availability",
        paragraphs: [
          "Product descriptions, images, prices, and availability are provided to help you choose your items. Availability can change, and an item in your cart is not reserved until your order is confirmed.",
          "We may contact you if we cannot fulfil an order as placed. If an order is changed or cancelled by us, any payment already received for the affected items will be refunded.",
        ],
      },
      {
        heading: "Pricing and payment",
        paragraphs: [
          "Prices and applicable delivery charges are displayed during checkout. Your order is subject to the payment options and confirmation shown there.",
        ],
      },
      {
        heading: "Delivery, returns, and cancellations",
        paragraphs: [
          "Delivery, refund, and cancellation requests are handled under the relevant store policies. Please provide accurate contact and delivery details when ordering.",
        ],
      },
      {
        heading: "Use of the store",
        paragraphs: [
          "Please use the store lawfully and provide accurate information when placing an order. We may update product information or these terms as the store changes.",
          "For questions about these terms, contact policezebrastore@gmail.com.",
        ],
      },
    ],
  },
  refund: {
    title: "Refund Policy",
    description: "How to request a return or refund for a Police Zebra order.",
    sections: [
      {
        heading: "Requesting a return",
        paragraphs: [
          "Contact us within 7 days of receiving your order and include your order number, the item you want to return, and the reason for the request.",
          "Items should be unused, unwashed, and returned in their original condition with tags and packaging where available. Please wait for return instructions before sending an item back.",
        ],
      },
      {
        heading: "Refunds",
        paragraphs: [
          "Once a return is received and reviewed, we will let you know whether the refund is approved. Approved refunds are sent to the original payment method where possible; processing time may depend on your payment provider.",
        ],
      },
      {
        heading: "Need help?",
        paragraphs: [
          "Email policezebrastore@gmail.com or call/WhatsApp +233 55 985 7144 with your order details.",
        ],
      },
    ],
  },
  shipping: {
    title: "Shipping Policy",
    description: "Information about order processing and delivery.",
    sections: [
      {
        heading: "Delivery options and charges",
        paragraphs: [
          "Available delivery destinations, options, and any applicable charges are shown during checkout before you place your order.",
        ],
      },
      {
        heading: "Processing and delivery times",
        paragraphs: [
          "Orders are prepared after payment is confirmed. Any delivery estimate shown at checkout is an estimate and may be affected by courier operations, public holidays, weather, or other circumstances outside our control.",
        ],
      },
      {
        heading: "Delivery details",
        paragraphs: [
          "Please check that your delivery address and contact number are accurate before submitting your order. Contact us with your order number if your delivery is delayed or your details need attention.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [
          "For shipping questions, email policezebrastore@gmail.com or call/WhatsApp +233 55 985 7144.",
        ],
      },
    ],
  },
  cancellation: {
    title: "Cancellation Policy",
    description: "How to request a change or cancellation to an order.",
    sections: [
      {
        heading: "Requesting a cancellation",
        paragraphs: [
          "Contact us as soon as possible with your order number if you need to cancel or change an order. We can cancel or change an order only if it has not already been prepared or dispatched.",
        ],
      },
      {
        heading: "After dispatch",
        paragraphs: [
          "Orders that have already been dispatched cannot be cancelled. Once received, you may contact us to request a return in line with our refund policy.",
        ],
      },
      {
        heading: "Refunds for cancelled orders",
        paragraphs: [
          "If a cancellation is approved after payment, the refund will be issued to the original payment method where possible. Processing time may depend on your payment provider.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [
          "Email policezebrastore@gmail.com or call/WhatsApp +233 55 985 7144. Include your order number so we can locate your order.",
        ],
      },
    ],
  },
};

export const FAQs = () => (
  <>
    <PageHeader
      eyebrow="Help center"
      title="FAQs"
      description="Quick answers to common questions about ordering, delivery, and returns."
      crumb="FAQs"
    />
    <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      <div className="divide-y divide-(--border)">
        {faqs.map((faq) => (
          <section key={faq.question} className="py-6 first:pt-0">
            <h2 className="text-lg font-semibold text-(--black)">
              {faq.question}
            </h2>
            <p className="mt-2 leading-7 text-(--grey)">{faq.answer}</p>
            {faq.link && (
              <Link
                to={faq.link.to}
                className="mt-2 inline-block font-medium text-(--navy) underline"
              >
                Read our {faq.link.label.toLowerCase()}
              </Link>
            )}
          </section>
        ))}
      </div>
    </main>
  </>
);

export const CustomerFeedback = () => {
  const submitFeedback = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = [
      `Name: ${form.get("name")}`,
      `Email: ${form.get("email")}`,
      `Order number: ${form.get("orderNumber") || "Not provided"}`,
      "",
      "Feedback:",
      form.get("feedback"),
    ].join("\n");
    const subject = encodeURIComponent("Customer feedback");
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${encodeURIComponent(body)}`;
  };

  return (
    <>
      <PageHeader
        eyebrow="We'd love to hear from you"
        title="Customer feedback"
        description="Tell us about your experience with Police Zebra."
        crumb="Customer feedback"
      />
      <main className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
        <form onSubmit={submitFeedback} className="space-y-5">
          <p className="text-sm leading-6 text-(--grey)">
            Submitting this form opens an email draft addressed to{" "}
            {SUPPORT_EMAIL}.
          </p>
          <label className="block text-sm font-medium text-(--black)">
            Your name
            <input
              name="name"
              required
              autoComplete="name"
              className="mt-2 w-full rounded-md border border-(--border) px-4 py-3"
            />
          </label>
          <label className="block text-sm font-medium text-(--black)">
            Email address
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              className="mt-2 w-full rounded-md border border-(--border) px-4 py-3"
            />
          </label>
          <label className="block text-sm font-medium text-(--black)">
            Order number (optional)
            <input
              name="orderNumber"
              className="mt-2 w-full rounded-md border border-(--border) px-4 py-3"
            />
          </label>
          <label className="block text-sm font-medium text-(--black)">
            Your feedback
            <textarea
              name="feedback"
              required
              rows={5}
              className="mt-2 w-full resize-y rounded-md border border-(--border) px-4 py-3"
            />
          </label>
          <button
            type="submit"
            className="cursor-pointer rounded-md bg-(--navy) px-6 py-3 font-semibold text-(--white) transition-colors hover:bg-[#061a33]"
          >
            Send feedback
          </button>
        </form>
      </main>
    </>
  );
};

export const PolicyPage = ({ policy }: { policy: PolicyKey }) => {
  const content = policies[policy];

  return (
    <>
      <PageHeader
        eyebrow="Customer information"
        title={content.title}
        description={content.description}
        crumb={content.title}
      />
      <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <div className="space-y-8">
          {content.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-xl font-semibold text-(--black)">
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <p
                  key={paragraph}
                  className="mt-3 leading-7 text-(--grey)"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </main>
    </>
  );
};
