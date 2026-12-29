"use client";

import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { PlusIcon } from "lucide-react";

const FAQ_DATA = [
    {
        question: "What does the interview process look like?",
        answer:
            "Our process is designed to be transparent and respectful of your time: an introductory chat (30 min), a practical async or live craft exercise relevant to the role, a technical or portfolio deep-dive with future teammates, and a final founder conversation.",
    },
    {
        question: "Do I need to live in a specific timezone?",
        answer:
            "Most roles are remote-first and open globally. We collaborate asynchronously through clear written specs and keep a few overlapping hours for real-time pairing and design reviews.",
    },
    {
        question: "How quickly will I hear back after applying?",
        answer:
            "Every application is reviewed by a real member of our hiring team. You can expect a response within 3 business days, whether we move forward or not.",
    },
    {
        question: "What if I do not see an exact role that matches my background?",
        answer:
            "We are always glad to meet exceptional builders. Reach out to careers@shadcnspace.com with links to your work and a short note on how you would like to contribute.",
    },
];

export default function FaqSection() {
    return (
        <section id="faq" className="py-8 md:py-12 lg:py-16">
            <div className="max-w-7xl mx-auto xl:px-16 lg:px-8 px-4 flex flex-col gap-12">
                <div className="flex flex-col gap-4 items-center text-center">
                    <Badge
                        variant="outline"
                        className="text-sm h-auto py-1 px-3 font-normal"
                    >
                        Hiring FAQ
                    </Badge>
                    <h2 className="text-3xl md:text-4xl font-medium text-foreground tracking-tight max-w-xl">
                        Questions about joining our team
                    </h2>
                </div>
                <Accordion className="w-full flex flex-col gap-4">
                    {FAQ_DATA.map((faq, index) => (
                        <AccordionItem
                            key={`faq-${index}`}
                            value={`faq-${index}`}
                            className="p-6 border border-border rounded-2xl flex flex-col gap-3 data-[open]:bg-accent/50 transition-colors"
                        >
                            <AccordionTrigger className="p-0 text-lg md:text-xl font-medium hover:no-underline **:data-[slot=accordion-trigger-icon]:hidden cursor-pointer">
                                {faq.question}
                                <PlusIcon className="size-5 shrink-0 transition-transform duration-200 group-aria-expanded/accordion-trigger:rotate-45" />
                            </AccordionTrigger>
                            <AccordionContent className="p-0 text-muted-foreground text-base leading-relaxed">
                                {faq.answer}
                            </AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </div>
        </section>
    );
}
