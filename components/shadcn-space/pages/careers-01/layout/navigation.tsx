"use client";

import { useCallback, useEffect, useState, ComponentType } from "react";
import Logo from "@/assets/logo/logo";
import { Button } from "@/components/ui/button";
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
    ArrowRight,
    Briefcase,
    ChevronDown,
    CodeXml,
    Equal,
    Layers,
    Sparkles,
    X,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export type NavigationItem = {
    title: string;
    description?: string;
    icon?: ComponentType<{ size?: number; className?: string }>;
    href?: string;
};

export type NavigationSection = {
    title: string;
    subtitle?: string;
    href?: string;
    items?: NavigationItem[];
    layout?: "list" | "grid";
};

const navigationData: NavigationSection[] = [
    {
        title: "Teams",
        subtitle: "Departments",
        layout: "list",
        items: [
            {
                title: "Engineering",
                description: "Build fast, accessible UI systems",
                icon: CodeXml,
                href: "#open-positions",
            },
            {
                title: "Design",
                description: "Craft cohesive design tokens and flows",
                icon: Sparkles,
                href: "#open-positions",
            },
            {
                title: "Product",
                description: "Shape the developer experience roadmap",
                icon: Layers,
                href: "#open-positions",
            },
            {
                title: "Growth",
                description: "Connect with builders worldwide",
                icon: Briefcase,
                href: "#open-positions",
            },
        ],
    },
    {
        title: "Open Roles",
        href: "#open-positions",
    },
    {
        title: "FAQ",
        href: "#faq",
    },
];

const NavActions = ({ className }: { className?: string }) => (
    <div
        className={cn("flex flex-col lg:flex-row items-center gap-2", className)}
    >
        <Button
            nativeButton={false}
            render={<a href="#open-positions" />}
            className="h-10 px-5 py-2.5 rounded-lg hover:bg-primary/80 w-full lg:w-fit cursor-pointer"
        >
            View Open Roles
        </Button>
    </div>
);

const SubMenu = ({ section }: { section: NavigationSection }) => {
    const [hoveredSubIndex, setHoveredSubIndex] = useState<number | null>(null);

    if (!section.items) return null;

    return (
        <>
            <NavigationMenuTrigger className="relative z-10 py-1.5 text-base font-medium rounded-lg text-muted-foreground hover:text-foreground hover:bg-transparent hover:shadow-xs transition tracking-normal data-[state=open]:bg-transparent data-[state=open]:text-foreground border-none shadow-none focus:bg-transparent h-auto bg-transparent cursor-pointer">
                {section.title}
            </NavigationMenuTrigger>
            <NavigationMenuContent
                className={cn(
                    "p-2 rounded-xl z-50",
                    section.layout === "grid" ? "w-md" : "w-fit",
                )}
            >
                <div
                    className={cn(
                        "relative",
                        section.layout === "grid"
                            ? "grid grid-cols-2"
                            : "flex flex-col",
                    )}
                    onMouseLeave={() => setHoveredSubIndex(null)}
                >
                    {section.items.map((item, idx) => {
                        const isSubHovered = hoveredSubIndex === idx;
                        return (
                            <NavigationMenuLink
                                key={item.title}
                                href={item.href || "#"}
                                onMouseEnter={() => setHoveredSubIndex(idx)}
                                className="relative flex items-center gap-3 rounded-lg transition-all group mb-0 p-2"
                            >
                                <AnimatePresence>
                                    {isSubHovered && (
                                        <motion.div
                                            layoutId={`careers-sub-nav-hover-bg-${section.title}`}
                                            className="absolute inset-0 bg-muted/80 rounded-lg"
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            transition={{
                                                type: "spring",
                                                stiffness: 400,
                                                damping: 30,
                                            }}
                                        />
                                    )}
                                </AnimatePresence>

                                {item.icon && (
                                    <div className="relative z-10 flex items-center justify-center p-3 rounded-lg bg-muted group-hover:bg-background transition-colors min-w-10 h-10">
                                        <item.icon size={16} />
                                    </div>
                                )}
                                <div className="relative z-10 space-y-0.5">
                                    <div className="text-sm font-medium text-foreground mb-0 flex items-center gap-1">
                                        <p>{item.title}</p>
                                        <ArrowRight
                                            size={12}
                                            className="size-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200"
                                        />
                                    </div>
                                    <p className="text-xs text-muted-foreground font-normal">
                                        {item.description}
                                    </p>
                                </div>
                            </NavigationMenuLink>
                        );
                    })}
                </div>
            </NavigationMenuContent>
        </>
    );
};

const Navbar = () => {
    const [sticky, setSticky] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    const handleScroll = useCallback(() => {
        setSticky((prev) => {
            const next = window.scrollY > 50;
            return prev !== next ? next : prev;
        });
    }, []);

    const handleResize = useCallback(() => {
        if (window.innerWidth >= 1024) setIsOpen((prev) => (prev ? false : prev));
    }, []);

    useEffect(() => {
        window.addEventListener("scroll", handleScroll);
        window.addEventListener("resize", handleResize);

        return () => {
            window.removeEventListener("scroll", handleScroll);
            window.removeEventListener("resize", handleResize);
        };
    }, [handleScroll, handleResize]);

    return (
        <header
            className={cn(
                "sticky top-0 z-50 bg-background border-b w-full transition-all duration-500",
                sticky ? "shadow-sm dark:shadow-white/10" : "shadow-none",
            )}
        >
            <div className="max-w-7xl xl:px-16 lg:px-8 px-4 py-4 mx-auto">
                <nav
                    className={cn(
                        "w-full flex items-center h-fit justify-between gap-3.5 lg:gap-6 transition-all duration-500",
                    )}
                >
                    <a href="#" className="hover:opacity-80 transition-opacity">
                        <Logo />
                    </a>
                    <div>
                        <NavigationMenu
                            className="max-lg:hidden p-0.5 rounded-full"
                            onMouseLeave={() => setHoveredIndex(null)}
                        >
                            <NavigationMenuList className="flex gap-1 relative">
                                {navigationData.map((section, index) => {
                                    const isHovered = hoveredIndex === index;
                                    return (
                                        <NavigationMenuItem
                                            key={section.title}
                                            onMouseEnter={() => setHoveredIndex(index)}
                                            className="relative"
                                        >
                                            <AnimatePresence>
                                                {isHovered && (
                                                    <motion.div
                                                        layoutId="careers-nav-hover-bg"
                                                        className="absolute inset-0 bg-muted rounded-lg"
                                                        initial={{ opacity: 0 }}
                                                        animate={{ opacity: 1 }}
                                                        exit={{ opacity: 0 }}
                                                        transition={{
                                                            type: "spring",
                                                            stiffness: 400,
                                                            damping: 35,
                                                        }}
                                                    />
                                                )}
                                            </AnimatePresence>

                                            {section.items ? (
                                                <SubMenu section={section} />
                                            ) : (
                                                <NavigationMenuLink
                                                    href={section.href || "#"}
                                                    className="relative z-10 px-2 lg:px-4 py-1.5 text-base font-medium rounded-lg text-muted-foreground hover:text-foreground hover:bg-transparent hover:shadow-xs transition tracking-normal block"
                                                >
                                                    {section.title}
                                                </NavigationMenuLink>
                                            )}
                                        </NavigationMenuItem>
                                    );
                                })}
                            </NavigationMenuList>
                        </NavigationMenu>
                    </div>
                    <NavActions className="hidden lg:flex" />

                    <div className="lg:hidden">
                        <Sheet open={isOpen} onOpenChange={setIsOpen}>
                            <SheetTrigger
                                render={
                                    <Button
                                        size="icon"
                                        className="rounded-lg p-2 flex items-center justify-center transition-colors h-10 w-10 cursor-pointer hover:bg-primary/80"
                                    />
                                }
                            >
                                <Equal strokeWidth={2.5} className="size-4 shrink-0" />
                                <span className="sr-only">Toggle Menu</span>
                            </SheetTrigger>
                            <SheetContent
                                showCloseButton={false}
                                side="right"
                                className="w-full sm:w-96 p-0 flex flex-col gap-0 border-l"
                            >
                                <SheetHeader className="px-6 py-4 border-b flex flex-row items-center justify-between space-y-0">
                                    <SheetTitle className="sr-only">Menu</SheetTitle>
                                    <a href="#" className="hover:opacity-80 transition-opacity">
                                        <Logo />
                                    </a>
                                    <SheetClose
                                        render={
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-9 w-9 rounded-full cursor-pointer"
                                            />
                                        }
                                    >
                                        <X className="size-4" />
                                        <span className="sr-only">Close Menu</span>
                                    </SheetClose>
                                </SheetHeader>
                                <ScrollArea className="flex-1 px-6 py-4">
                                    <div className="flex flex-col gap-2">
                                        {navigationData.map((section) =>
                                            section.items ? (
                                                <Collapsible key={section.title} className="w-full">
                                                    <CollapsibleTrigger className="flex items-center justify-between w-full py-2.5 text-base font-medium text-foreground hover:text-primary transition-colors cursor-pointer group">
                                                        {section.title}
                                                        <ChevronDown className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                                                    </CollapsibleTrigger>
                                                    <CollapsibleContent className="flex flex-col gap-1 pl-3 pb-2">
                                                        {section.items.map((item) => (
                                                            <a
                                                                key={item.title}
                                                                href={item.href || "#"}
                                                                onClick={() => setIsOpen(false)}
                                                                className="py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                                                            >
                                                                {item.title}
                                                            </a>
                                                        ))}
                                                    </CollapsibleContent>
                                                </Collapsible>
                                            ) : (
                                                <a
                                                    key={section.title}
                                                    href={section.href || "#"}
                                                    onClick={() => setIsOpen(false)}
                                                    className="py-2.5 text-base font-medium text-foreground hover:text-primary transition-colors"
                                                >
                                                    {section.title}
                                                </a>
                                            ),
                                        )}
                                    </div>
                                </ScrollArea>
                                <div className="p-6 border-t">
                                    <NavActions className="w-full" />
                                </div>
                            </SheetContent>
                        </Sheet>
                    </div>
                </nav>
            </div>
        </header>
    );
};

export default Navbar;
