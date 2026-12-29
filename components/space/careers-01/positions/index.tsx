"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
    ArrowUpRight,
    CheckCircle2,
    Clock,
    MapPin,
    Search,
} from "lucide-react";
import { motion } from "motion/react";

type Department = "All" | "Engineering" | "Design" | "Product" | "Growth";

type JobPosition = {
    id: string;
    title: string;
    department: Exclude<Department, "All">;
    location: string;
    type: string;
    compensation: string;
    summary: string;
    responsibilities: string[];
    requirements: string[];
    niceToHave: string[];
};

const departments: Department[] = [
    "All",
    "Engineering",
    "Design",
    "Product",
    "Growth",
];

const openPositions: JobPosition[] = [
    {
        id: "senior-frontend-engineer",
        title: "Senior Frontend Engineer (Design Systems)",
        department: "Engineering",
        location: "Remote (Global)",
        type: "Full-time",
        compensation: "$150k - $185k",
        summary:
            "Architect accessible React and Tailwind CSS component primitives, registry tooling, and interactive documentation experiences.",
        responsibilities: [
            "Design and maintain accessible React and Tailwind CSS component primitives",
            "Improve registry and CLI tooling so components install cleanly",
            "Review code and set standards for API design, performance, and accessibility",
            "Partner with designers to turn Figma specs into production components",
        ],
        requirements: [
            "5+ years building production interfaces with React and TypeScript",
            "Strong knowledge of Tailwind CSS and design tokens",
            "Hands-on experience with WCAG accessibility and keyboard interactions",
        ],
        niceToHave: [
            "Experience with Base UI or Radix UI",
            "Open-source contributions",
        ],
    },
    {
        id: "fullstack-product-engineer",
        title: "Full-Stack Product Engineer",
        department: "Engineering",
        location: "Remote (EU / US)",
        type: "Full-time",
        compensation: "$140k - $175k",
        summary:
            "Build end-to-end Next.js workflows, CLI integrations, and real-time preview infrastructure for thousands of developers.",
        responsibilities: [
            "Ship end-to-end features in Next.js, from database schema to interface",
            "Build CLI integrations and live preview infrastructure",
            "Design reliable APIs for authentication, billing, and the component registry",
            "Monitor performance and fix issues in production",
        ],
        requirements: [
            "4+ years of full-stack development with TypeScript",
            "Experience with Next.js, PostgreSQL, and an ORM such as Prisma",
            "Comfort owning a feature from idea to release",
        ],
        niceToHave: [
            "Experience building developer tools",
            "Familiarity with authentication and payment systems",
        ],
    },
    {
        id: "staff-product-designer",
        title: "Staff Product Designer",
        department: "Design",
        location: "Remote (Global)",
        type: "Full-time",
        compensation: "$145k - $180k",
        summary:
            "Own our visual design language across Figma UI kits, dark/light token systems, and multi-page SaaS templates.",
        responsibilities: [
            "Own the visual design language across the product and Figma UI kits",
            "Define light and dark token systems with engineering",
            "Design multi-page SaaS templates from research to final handoff",
            "Mentor designers and lead design critiques",
        ],
        requirements: [
            "7+ years of product design experience",
            "A portfolio showing systems thinking and strong visual craft",
            "Expert Figma skills, including variables and component libraries",
        ],
        niceToHave: [
            "Basic knowledge of HTML, CSS, or React",
            "Experience designing for developer audiences",
        ],
    },
    {
        id: "design-engineer",
        title: "Design Engineer",
        department: "Design",
        location: "Remote (Global)",
        type: "Full-time",
        compensation: "$135k - $165k",
        summary:
            "Bridge Figma and production code with crisp micro-interactions, motion choreography, and pixel-accurate components.",
        responsibilities: [
            "Turn Figma designs into pixel-accurate React components",
            "Craft micro-interactions and motion that give clear feedback",
            "Prototype new ideas quickly in code",
            "Keep design tokens in sync between Figma and the codebase",
        ],
        requirements: [
            "3+ years of front-end or design engineering experience",
            "Strong CSS, React, and animation skills",
            "A careful eye for spacing, typography, and detail",
        ],
        niceToHave: [
            "Experience with the Motion library",
            "Background in visual or interaction design",
        ],
    },
    {
        id: "product-manager-dx",
        title: "Product Manager, Developer Experience",
        department: "Product",
        location: "London or Remote",
        type: "Full-time",
        compensation: "$140k - $170k",
        summary:
            "Shape our component roadmap, gather feedback from engineering teams, and guide high-impact product launches.",
        responsibilities: [
            "Own the component and template roadmap",
            "Interview engineering teams and turn feedback into priorities",
            "Write clear specs and coordinate product launches",
            "Track adoption and decide what to improve next",
        ],
        requirements: [
            "4+ years of product management experience",
            "Experience with developer tools or technical products",
            "Strong written communication in a remote team",
        ],
        niceToHave: [
            "Previous work as a software engineer",
            "Familiarity with the Shadcn UI ecosystem",
        ],
    },
    {
        id: "developer-advocate",
        title: "Developer Advocate",
        department: "Growth",
        location: "Remote (Global)",
        type: "Full-time",
        compensation: "$120k - $150k",
        summary:
            "Create technical guides, starter templates, and video walkthroughs that help developers ship faster with Shadcn UI.",
        responsibilities: [
            "Write technical guides and build starter templates",
            "Record video walkthroughs of new components and workflows",
            "Answer questions and gather feedback from the developer community",
            "Share recurring pain points with the product team",
        ],
        requirements: [
            "3+ years in software development or developer relations",
            "Working knowledge of React and Next.js",
            "Clear writing and presentation skills",
        ],
        niceToHave: [
            "An existing technical blog or video channel",
            "Experience speaking at meetups or conferences",
        ],
    },
];

const PositionsSection = () => {
    const [selectedDepartment, setSelectedDepartment] =
        useState<Department>("All");
    const [searchQuery, setSearchQuery] = useState("");
    const [activeRole, setActiveRole] = useState<JobPosition | null>(null);
    const [submitted, setSubmitted] = useState(false);
    const [detailRole, setDetailRole] = useState<JobPosition | null>(null);

    const filteredPositions = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return openPositions.filter((role) => {
            const matchesDepartment =
                selectedDepartment === "All" ||
                role.department === selectedDepartment;
            const matchesQuery =
                !query ||
                role.title.toLowerCase().includes(query) ||
                role.department.toLowerCase().includes(query) ||
                role.location.toLowerCase().includes(query);
            return matchesDepartment && matchesQuery;
        });
    }, [selectedDepartment, searchQuery]);

    const handleOpenApply = (role: JobPosition) => {
        setActiveRole(role);
        setSubmitted(false);
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitted(true);
    };

    return (
        <section id="open-positions" className="py-8 md:py-12 lg:py-16">
            <div className="max-w-7xl mx-auto xl:px-16 lg:px-8 px-4 w-full">
                <div className="flex flex-col gap-10">
                    <motion.div
                        initial={{ y: 20, opacity: 0 }}
                        whileInView={{ y: 0, opacity: 1 }}
                        viewport={{ once: true }}
                        transition={{
                            duration: 0.7,
                            ease: [0.21, 0.47, 0.32, 0.98],
                        }}
                        className="flex flex-col lg:flex-row lg:items-end justify-between gap-6"
                    >
                        <div className="space-y-3 max-w-2xl">
                            <Badge
                                variant="outline"
                                className="px-3 py-1 h-auto text-sm font-normal"
                            >
                                Open Positions
                            </Badge>
                            <h2 className="text-3xl md:text-4xl font-medium text-foreground tracking-tight">
                                Find your next role
                            </h2>
                            <p className="text-base md:text-lg text-muted-foreground">
                                We are looking for curious, self-driven people who care deeply about software craft and developer ergonomics.
                            </p>
                        </div>

                        <div className="relative w-full lg:w-72">
                            <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <Input
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search roles or locations..."
                                aria-label="Search open roles"
                                className="pl-9 h-10 bg-background"
                            />
                        </div>
                    </motion.div>

                    <div className="flex flex-wrap items-center gap-2">
                        {departments.map((department) => {
                            const isActive = selectedDepartment === department;
                            return (
                                <Button
                                    key={department}
                                    type="button"
                                    variant={isActive ? "default" : "outline"}
                                    onClick={() => setSelectedDepartment(department)}
                                    className={cn(
                                        "rounded-full h-9 px-4 text-sm font-medium cursor-pointer",
                                        !isActive && "bg-background text-muted-foreground hover:text-foreground",
                                    )}
                                >
                                    {department}
                                </Button>
                            );
                        })}
                    </div>

                    {filteredPositions.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredPositions.map((role, index) => (
                                <motion.div
                                    key={role.id}
                                    initial={{ y: 16, opacity: 0 }}
                                    whileInView={{ y: 0, opacity: 1 }}
                                    viewport={{ once: true }}
                                    transition={{
                                        duration: 0.5,
                                        delay: index * 0.04,
                                        ease: [0.21, 0.47, 0.32, 0.98],
                                    }}
                                >
                                    <Card className="bg-card hover:border-foreground/30 transition-colors py-0 h-full">
                                        <CardContent className="p-6 flex flex-1 flex-col justify-between gap-6">
                                            <div className="space-y-2.5">
                                                <div className="flex flex-wrap items-center gap-2.5">
                                                    <Badge variant="secondary" className="font-normal">
                                                        {role.department}
                                                    </Badge>
                                                    <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                                                        <MapPin className="size-3.5" />
                                                        {role.location}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                                                        <Clock className="size-3.5" />
                                                        {role.type}
                                                    </span>
                                                    <span className="text-xs font-medium text-foreground">
                                                        {role.compensation}
                                                    </span>
                                                </div>
                                                <h3 className="text-xl font-medium text-foreground">
                                                    {role.title}
                                                </h3>
                                                <p className="text-sm md:text-base text-muted-foreground">
                                                    {role.summary}
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-2 gap-3">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => setDetailRole(role)}
                                                    className="h-10 px-5 cursor-pointer w-full bg-background"
                                                >
                                                    View Details
                                                </Button>
                                                <Button
                                                    type="button"
                                                    onClick={() => handleOpenApply(role)}
                                                    className="h-10 px-5 shrink-0 cursor-pointer group w-full"
                                                >
                                                    Apply Now
                                                    <ArrowUpRight className="size-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200" />
                                                </Button>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </motion.div>
                            ))}
                        </div>
                    ) : (
                        <Card className="border border-border bg-muted/40 py-12">
                            <CardContent className="flex flex-col items-center justify-center text-center gap-3">
                                <p className="text-lg font-medium text-foreground">
                                    No matching roles found
                                </p>
                                <p className="text-sm text-muted-foreground max-w-md">
                                    Try clearing your search or switching departments to explore all open positions.
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setSelectedDepartment("All");
                                        setSearchQuery("");
                                    }}
                                    className="mt-2 cursor-pointer"
                                >
                                    Reset Filters
                                </Button>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>

            <Dialog
                open={Boolean(detailRole)}
                onOpenChange={(open) => {
                    if (!open) setDetailRole(null);
                }}
            >
                <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto p-6">
                    <DialogHeader>
                        <DialogTitle>{detailRole?.title}</DialogTitle>
                        <DialogDescription>
                            {detailRole?.summary}
                        </DialogDescription>
                    </DialogHeader>
                    <dl className="grid grid-cols-2 gap-4 text-sm">
                        {[
                            ["Department", detailRole?.department],
                            ["Location", detailRole?.location],
                            ["Job type", detailRole?.type],
                            ["Compensation", detailRole?.compensation],
                        ].map(([label, value]) => (
                            <div key={label} className="space-y-1">
                                <dt className="text-muted-foreground">{label}</dt>
                                <dd className="font-medium text-foreground">{value}</dd>
                            </div>
                        ))}
                    </dl>
                    {[
                        {
                            heading: "Roles and responsibilities",
                            items: detailRole?.responsibilities,
                        },
                        {
                            heading: "Requirements",
                            items: detailRole?.requirements,
                        },
                        {
                            heading: "Nice to have",
                            items: detailRole?.niceToHave,
                        },
                    ].map(({ heading, items }) => (
                        <div key={heading} className="space-y-2 border-t border-border pt-4">
                            <h4 className="text-base font-medium text-foreground">
                                {heading}
                            </h4>
                            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                                {items?.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    ))}
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDetailRole(null)}
                            className="cursor-pointer"
                        >
                            Close
                        </Button>
                        <Button
                            type="button"
                            onClick={() => {
                                if (detailRole) handleOpenApply(detailRole);
                                setDetailRole(null);
                            }}
                            className="cursor-pointer"
                        >
                            Apply Now
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog
                open={Boolean(activeRole)}
                onOpenChange={(open) => {
                    if (!open) setActiveRole(null);
                }}
            >
                <DialogContent
                    className={cn(
                        "max-h-[90vh] overflow-y-auto",
                        submitted ? "sm:max-w-lg" : "sm:max-w-lg md:max-w-4xl p-0",
                    )}
                >
                    {submitted ? (
                        <div className="py-6 flex flex-col items-center text-center gap-4">
                            <div className="size-12 rounded-full bg-muted flex items-center justify-center text-foreground">
                                <CheckCircle2 className="size-6" />
                            </div>
                            <DialogHeader className="items-center text-center">
                                <DialogTitle>Application received</DialogTitle>
                                <DialogDescription>
                                    Thank you for applying for {activeRole?.title}. Our hiring team reviews every application and will reach out within 3 business days.
                                </DialogDescription>
                            </DialogHeader>
                            <Button
                                type="button"
                                onClick={() => setActiveRole(null)}
                                className="mt-2 cursor-pointer"
                            >
                                Done
                            </Button>
                        </div>
                    ) : (
                        <div className="grid md:grid-cols-2">
                            <div className="hidden md:flex items-center justify-center bg-muted dark:bg-foreground p-6">
                                <img
                                    src="https://images.shadcnspace.com/assets/pages/careers/hiring-img.webp"
                                    alt=""
                                    width={1512}
                                    height={1040}
                                    className="w-full h-auto"
                                />
                            </div>
                            <div className="flex flex-col gap-4 p-6">
                                    <DialogHeader>
                                        <DialogTitle>Apply for {activeRole?.title}</DialogTitle>
                                        <DialogDescription>
                                            {activeRole?.department} • {activeRole?.location} • {activeRole?.compensation}
                                        </DialogDescription>
                                    </DialogHeader>
                                    <form onSubmit={handleSubmit} className="space-y-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="applicant-name">Full name</Label>
                                            <Input
                                                id="applicant-name"
                                                required
                                                placeholder="Alex Morgan"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="applicant-email">Email address</Label>
                                            <Input
                                                id="applicant-email"
                                                type="email"
                                                required
                                                placeholder="alex@example.com"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="applicant-portfolio">
                                                Portfolio, GitHub, or LinkedIn URL
                                            </Label>
                                            <Input
                                                id="applicant-portfolio"
                                                type="url"
                                                required
                                                placeholder="https://github.com/alexmorgan"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="applicant-note">
                                                Why are you excited about this role?
                                            </Label>
                                            <Textarea
                                                id="applicant-note"
                                                rows={3}
                                                placeholder="Share a project you are proud of or what draws you to Shadcn Space..."
                                            />
                                        </div>
                                        <DialogFooter className="m-0 border-0 bg-transparent p-0">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setActiveRole(null)}
                                                className="cursor-pointer"
                                            >
                                                Cancel
                                            </Button>
                                            <Button type="submit" className="cursor-pointer">
                                                Submit Application
                                            </Button>
                                        </DialogFooter>
                                    </form>
                            </div>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </section>
    );
};

export default PositionsSection;
