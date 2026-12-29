"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const plans = [
    {
        name: "Basic",
        monthlyPrice: 9,
        yearlyPrice: 90,
        description: "Core essentials to get started",
        features: [
            "Access to core components",
            "Regular updates",
            "Basic page templates",
            "Community support",
            "Limited commercial use",
        ],
    },
    {
        name: "Standard",
        monthlyPrice: 19,
        yearlyPrice: 190,
        description: "More power, more flexibility",
        features: [
            "Everything in Basic",
            "Advanced UI components",
            "Full page templates",
            "Priority support",
            "Commercial license",
        ],
    },
    {
        name: "Premium",
        monthlyPrice: 49,
        yearlyPrice: 490,
        description: "All features. No limits",
        features: [
            "Everything in Standard",
            "Early access to new releases",
            "Exclusive premium templates",
            "Dedicated support",
            "Extended commercial rights",
        ],
    },
];

const Pricing = () => {
    const [isYearly, setIsYearly] = useState(false);

    return (
        <section className="bg-background overflow-hidden">
            <div className="max-w-7xl mx-auto px-4 md:px-8 lg:px-20 py-12 md:py-24">
                {/* Header */}
                <div className="flex flex-col items-center text-center gap-4 mb-12 md:mb-16">
                    <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-foreground">
                        Pick your perfect plan
                    </h2>
                    <p className="text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
                        Start simple with everything you need to get going, and upgrade anytime as your needs evolve.
                    </p>

                    {/* Toggle */}
                    <div className="mt-8 bg-muted p-1 rounded-xl flex items-center relative w-fit">
                        <button
                            onClick={() => setIsYearly(false)}
                            className={cn(
                                "relative z-10 px-6 py-2 text-sm font-medium transition-colors cursor-pointer rounded-lg", !isYearly ? "text-primary bg-background" : "text-muted-foreground"
                            )}
                        >
                            Monthly
                        </button>
                        <button
                            onClick={() => setIsYearly(true)}
                            className={cn(
                                "relative z-10 px-6 py-2 text-sm font-medium transition-colors cursor-pointer rounded-lg", isYearly ? "text-primary bg-background" : "text-muted-foreground"
                            )}
                        >
                            Yearly
                        </button>
                    </div>
                </div>

                {/* Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {plans.map((plan, index) => (
                        <motion.div
                            key={plan.name}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: index * 0.1, duration: 0.5 }}
                            className="bg-background border border-border rounded-2xl p-8 flex flex-col gap-8 duration-300"
                        >
                            <div className="flex flex-col gap-4">
                                <h3 className="text-2xl font-semibold text-foreground">
                                    {plan.name}
                                </h3>
                                <div className="flex items-baseline gap-1">
                                    <AnimatePresence mode="wait">
                                        <motion.span
                                            key={isYearly ? "yearly" : "monthly"}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10 }}
                                            transition={{ duration: 0.2 }}
                                            className="text-5xl font-medium tracking-tight text-foreground"
                                        >
                                            ${isYearly ? plan.yearlyPrice : plan.monthlyPrice}
                                        </motion.span>
                                    </AnimatePresence>
                                    <span className="text-muted-foreground">
                                        / per {isYearly ? "year" : "month"}
                                    </span>
                                </div>
                                <p className="text-lg text-muted-foreground leading-relaxed">
                                    {plan.description}
                                </p>
                            </div>
                            <Separator />
                            <ul className="flex flex-col gap-4 grow">
                                {plan.features.map((feature) => (
                                    <li key={feature} className="flex items-center gap-3 text-muted-foreground">
                                        <Check className="size-5 shrink-0" />
                                        <span className="text-base font-normal tracking-tight">{feature}</span>
                                    </li>
                                ))}
                            </ul>
                            <Button className="w-full h-10 rounded-lg font-medium text-sm cursor-pointer transition-all hover:bg-primary/90">
                                Select plan
                            </Button>
                        </motion.div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default Pricing;
