"use client";

import { useMemo, useState } from "react";
import { Check, HelpCircle, Search } from "lucide-react";
import { toast } from "sonner";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/context/AppContext";
import { ApiError, apiFetch } from "@/lib/api";

interface FaqGroup {
  id: string;
  category: string;
  items: { q: string; a: string }[];
}

const FAQ_GROUPS: FaqGroup[] = [
  {
    id: "shipping",
    category: "SHIPPING & DELIVERY",
    items: [
      {
        q: "How do I qualify for free shipping?",
        a: "Standard delivery is complimentary on all orders of ₹999 or above. Orders below ₹999 carry a flat ₹99 standard shipping fee.",
      },
      {
        q: "How long does delivery take?",
        a: "Standard delivery arrives within 5 business days. Express delivery (₹149) arrives within 2 business days across major pin codes.",
      },
      {
        q: "How can I track my GAZU order?",
        a: "Use the Track Order page in the top utility bar with your order number (e.g. GZU-2026-0001) and checkout email, or view live progress in your Member Account.",
      },
    ],
  },
  {
    id: "returns",
    category: "15-DAY EASY RETURNS",
    items: [
      {
        q: "What is GAZU's return and exchange window?",
        a: "You may request a free size exchange or refund within 15 days of delivery. Items must be unworn, unwashed, and include original tags.",
      },
      {
        q: "Can I exchange for a different size?",
        a: "Yes. Visit the 15-Day Easy Returns page, select your delivered item, choose Exchange Size, and pick your preferred size (XS–XL).",
      },
      {
        q: "When are refunds processed?",
        a: "Refunds are initiated within 48 hours of quality verification at pickup and reflect in your original payment method within 5–7 business days.",
      },
    ],
  },
  {
    id: "orders",
    category: "ORDERS & PAYMENT",
    items: [
      {
        q: "Do I need an account to place an order?",
        a: "No. GAZU supports seamless Guest Checkout. You can also create an account anytime to save addresses and merge your guest bag.",
      },
      {
        q: "Which payment methods are accepted?",
        a: "We support Credit/Debit Cards, UPI, Digital Wallets, and Cash on Delivery (COD) across India.",
      },
      {
        q: "How do I apply a promo code?",
        a: "Enter codes like GAZU10 or WELCOME200 inside the Cart Drawer, Full Cart page, or Checkout Order Summary before placing your order.",
      },
    ],
  },
  {
    id: "sizing",
    category: "SIZING & GARMENT CARE",
    items: [
      {
        q: "How does GAZU sizing run?",
        a: "Most GAZU silhouettes feature a relaxed editorial fit. Check the interactive CM/IN Size Guide on every product page or size down for a closer fit.",
      },
      {
        q: "How should I care for heavyweight organic cotton?",
        a: "Machine wash cold on a gentle cycle with similar monochrome shades, avoid bleach, and dry flat to preserve garment structure.",
      },
    ],
  },
];

function ContactSupportForm({
  defaultName,
  defaultEmail,
}: {
  defaultName: string;
  defaultEmail: string;
}) {
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [orderNumber, setOrderNumber] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedTicketId, setSubmittedTicketId] = useState<number | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      !name.trim() ||
      !email.trim() ||
      !subject.trim() ||
      !message.trim()
    ) {
      setError("Please fill in all required fields");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const ticket = await apiFetch<{ id: number }>("/support", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          order_number: orderNumber.trim() || null,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      setSubmittedTicketId(ticket.id);
      toast.success("Support ticket submitted");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to send support request right now";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedTicketId !== null) {
    return (
      <div className="border border-[#E5E4E0] bg-white p-8 text-center">
        <div className="mx-auto flex size-11 items-center justify-center bg-[#111111] text-white">
          <Check className="size-5" strokeWidth={1.5} />
        </div>
        <p className="mt-4 text-[10px] font-medium tracking-[0.2em] text-[#15803D] uppercase">
          TICKET #{submittedTicketId} RECEIVED
        </p>
        <h3 className="mt-2 font-heading text-base font-bold tracking-[0.14em] text-[#111111] uppercase">
          WE&apos;LL BE IN TOUCH SOON
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-[#666666]">
          Our client care team has logged your inquiry and will respond to{" "}
          <span className="font-medium text-[#111111]">{email}</span> within 24
          hours.
        </p>
        <button
          type="button"
          onClick={() => {
            setSubmittedTicketId(null);
            setOrderNumber("");
            setSubject("");
            setMessage("");
          }}
          className="mt-6 h-10 cursor-pointer rounded-none border border-[#111111] bg-white px-6 text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase transition-colors hover:bg-[#111111] hover:text-white"
        >
          SUBMIT ANOTHER INQUIRY
        </button>
      </div>
    );
  }

  return (
    <div className="border border-[#E5E4E0] bg-white p-6 sm:p-8">
      <h2 className="border-b border-[#E5E4E0] pb-4 font-heading text-sm font-bold tracking-[0.18em] text-[#111111] uppercase">
        CONTACT SUPPORT
      </h2>
      <p className="mt-3 text-xs leading-relaxed text-[#666666]">
        Need help with sizing, delivery, or an active order? Send us a direct
        message.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="sup-name"
            className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
          >
            NAME
          </label>
          <input
            id="sup-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sup-email"
            className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
          >
            EMAIL ADDRESS
          </label>
          <input
            id="sup-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sup-order"
            className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
          >
            ORDER NUMBER (OPTIONAL)
          </label>
          <input
            id="sup-order"
            type="text"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="GZU-2026-0001"
            className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] uppercase focus:border-[#111111] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sup-subject"
            className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
          >
            SUBJECT
          </label>
          <input
            id="sup-subject"
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Order status / Sizing / Returns"
            className="h-10 w-full rounded-none border border-[#E5E4E0] bg-white px-3 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sup-message"
            className="mb-1.5 block text-[10px] font-semibold tracking-[0.18em] text-[#111111] uppercase"
          >
            MESSAGE
          </label>
          <Textarea
            id="sup-message"
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can we assist you?"
            className="min-h-28 rounded-none border border-[#E5E4E0] bg-white text-xs text-[#111111] focus-visible:border-[#111111] focus-visible:ring-0"
          />
        </div>

        {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-11 w-full cursor-pointer rounded-none bg-[#111111] text-[11px] font-semibold tracking-[0.18em] text-white uppercase transition-colors hover:bg-[#262626] disabled:opacity-50"
        >
          {isSubmitting ? "SENDING..." : "SEND MESSAGE"}
        </button>
      </form>
    </div>
  );
}

export default function HelpPage() {
  const { user } = useApp();
  const [faqQuery, setFaqQuery] = useState("");

  const filteredGroups = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_GROUPS;

    return FAQ_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.q.toLowerCase().includes(q) ||
          item.a.toLowerCase().includes(q) ||
          group.category.toLowerCase().includes(q)
      ),
    })).filter((group) => group.items.length > 0);
  }, [faqQuery]);

  return (
    <div className="bg-[#F7F6F3] py-12 sm:py-16">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        {/* Header */}
        <div className="border-b border-[#E5E4E0] pb-8">
          <div className="flex items-center gap-2 text-[10px] font-medium tracking-[0.2em] text-[#666666] uppercase">
            <HelpCircle className="size-3.5" strokeWidth={1.5} />
            <span>CLIENT CARE</span>
          </div>
          <div className="mt-2 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <h1 className="font-heading text-2xl font-bold tracking-[0.14em] text-[#111111] uppercase sm:text-3xl">
                HELP CENTER
              </h1>
              <p className="mt-2 text-xs text-[#666666]">
                Answers on shipping, 15-day returns, payments, and sizing.
              </p>
            </div>

            {/* Quick FAQ Search */}
            <div className="flex w-full items-center border border-[#E5E4E0] bg-white px-3 md:w-80">
              <Search
                className="size-4 shrink-0 text-[#666666]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="SEARCH FAQ..."
                aria-label="Search frequently asked questions"
                className="h-10 w-full bg-transparent px-2.5 text-xs text-[#111111] placeholder:text-[10px] placeholder:tracking-[0.16em] placeholder:text-[#666666] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 2-Column Content: FAQs Left, Contact Form Right */}
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            {filteredGroups.length === 0 ? (
              <div className="border border-[#E5E4E0] bg-white p-10 text-center">
                <p className="text-xs text-[#666666]">
                  No FAQ entries matched &ldquo;{faqQuery}&rdquo;. Send us a
                  message using the contact form.
                </p>
              </div>
            ) : (
              filteredGroups.map((group) => (
                <section
                  key={group.id}
                  id={group.id}
                  className="border border-[#E5E4E0] bg-white p-6 sm:p-8"
                >
                  <h2 className="border-b border-[#E5E4E0] pb-3 font-heading text-xs font-bold tracking-[0.18em] text-[#111111] uppercase">
                    {group.category}
                  </h2>

                  <Accordion type="multiple" className="divide-y divide-[#E5E4E0]">
                    {group.items.map((item, idx) => (
                      <AccordionItem
                        key={item.q}
                        value={`${group.id}-${idx}`}
                        className="border-b-0"
                      >
                        <AccordionTrigger className="cursor-pointer rounded-none py-4 text-left text-xs font-semibold text-[#111111] hover:no-underline">
                          {item.q}
                        </AccordionTrigger>
                        <AccordionContent className="pb-4 text-xs leading-relaxed text-[#666666]">
                          {item.a}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </section>
              ))
            )}
          </div>

          <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
            <ContactSupportForm
              key={user?.id ?? "guest"}
              defaultName={user?.full_name ?? ""}
              defaultEmail={user?.email ?? ""}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
