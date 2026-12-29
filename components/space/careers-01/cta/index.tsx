"use client";

import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

const CTASection = () => {
    return (
        <section className="py-8 md:py-12 lg:py-16 dark">
            <div className="max-w-7xl mx-auto xl:px-16 lg:px-8 px-4">
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{
                        duration: 0.8,
                        ease: [0.21, 0.47, 0.32, 0.98],
                    }}
                    className="bg-background border border-border rounded-2xl sm:px-8 px-6 sm:py-16 py-12 flex flex-col items-center justify-center gap-6"
                >
                    <p className="sm:text-4xl text-3xl font-medium text-white tracking-tight text-center max-w-3xl">
                        Do not see the right role yet? We still want to hear from you.
                    </p>
                    <p className="text-base text-muted-foreground text-center max-w-xl">
                        Send us your portfolio, GitHub, or a note about what you love building and we will keep you in mind for upcoming openings.
                    </p>
                    <Button
                        nativeButton={false}
                        render={<a href="mailto:careers@shadcnspace.com" />}
                        className="h-10 px-5 shadow-xs font-medium text-sm gap-2 cursor-pointer group"
                    >
                        Send General Application
                        <ArrowRight size={16} className="group-hover:-rotate-45 duration-200" />
                    </Button>
                </motion.div>
            </div>
        </section>
    );
};

export default CTASection;
