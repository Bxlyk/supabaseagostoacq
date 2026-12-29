import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Side = "top" | "right" | "bottom" | "left";
type Connector = "tab" | "socket";

const SIZE = 303;
const RADIUS = 28;
const MID = SIZE / 2;

// Each edge: its midpoint, the drawing direction, and the outward direction.
const edges = {
    top: { mid: [MID, 0], along: [1, 0], out: [0, -1] },
    right: { mid: [SIZE, MID], along: [0, 1], out: [1, 0] },
    bottom: { mid: [MID, SIZE], along: [-1, 0], out: [0, 1] },
    left: { mid: [0, MID], along: [0, -1], out: [-1, 0] },
} as const;

// Knob outline as [distance along the edge, distance away from the edge].
const knob = [
    [[-20, 8], [-15, 15], [-15, 22]],
    [[-15, 32], [-27, 36], [-27, 52]],
    [[-27, 67], [-15, 79], [0, 79]],
    [[15, 79], [27, 67], [27, 52]],
    [[27, 36], [15, 32], [15, 22]],
    [[15, 15], [20, 8], [27, 0]],
];

const drawEdge = (side: Side, connector?: Connector) => {
    if (!connector) return "";
    const { mid, along, out } = edges[side];
    const direction = connector === "tab" ? 1 : -1;
    const point = ([u, v]: number[]) =>
        `${mid[0] + along[0] * u + out[0] * v * direction} ${mid[1] + along[1] * u + out[1] * v * direction}`;
    const curves = knob.map((curve) => `C ${curve.map(point).join(", ")}`);
    return `L ${point([-27, 0])} ${curves.join(" ")}`;
};

const getPiecePath = (connectors: Partial<Record<Side, Connector>>) =>
    [
        `M ${RADIUS} 0`,
        drawEdge("top", connectors.top),
        `L ${SIZE - RADIUS} 0 Q ${SIZE} 0 ${SIZE} ${RADIUS}`,
        drawEdge("right", connectors.right),
        `L ${SIZE} ${SIZE - RADIUS} Q ${SIZE} ${SIZE} ${SIZE - RADIUS} ${SIZE}`,
        drawEdge("bottom", connectors.bottom),
        `L ${RADIUS} ${SIZE} Q 0 ${SIZE} 0 ${SIZE - RADIUS}`,
        drawEdge("left", connectors.left),
        `L 0 ${RADIUS} Q 0 0 ${RADIUS} 0 Z`,
    ].join(" ");

// Stacking order lets each tab sit on top of the neighbouring piece.
const steps = [
    {
        title: "Identifying Candidates",
        description: "Finalising the candidates that tick all our check boxes.",
        path: getPiecePath({ left: "socket", right: "tab", bottom: "tab" }),
        className: "lg:z-20",
    },
    {
        title: "Interviews",
        description: "Interviewing the ones that have the skills that work for us.",
        path: getPiecePath({ top: "tab" }),
        className: "lg:z-10",
    },
    {
        title: "Decision",
        description: "Based on the interview, we make our decision.",
        path: getPiecePath({ left: "tab", bottom: "tab" }),
        className: "lg:z-20",
    },
    {
        title: "Hiring",
        description: "If everything is up to par, we are good to take you on board.",
        path: getPiecePath({ left: "tab", top: "tab", right: "socket" }),
        className: "lg:z-30",
    },
];

const ProcessSection = () => {
    return (
        <section id="recruitment-process" className="py-8 md:py-12 lg:py-16">
            <div className="max-w-7xl mx-auto px-4 lg:px-8 xl:px-16 w-full">
                <div className="flex flex-col gap-10 lg:gap-4">
                    <div className="space-y-3 max-w-xl">
                        <Badge
                            variant="outline"
                            className="px-3 py-1 h-auto text-sm font-normal"
                        >
                            Our recruitment process
                        </Badge>
                        <h2 className="text-3xl md:text-4xl font-medium text-foreground tracking-tight">
                            A transparent, smooth process to get you on board.
                        </h2>
                    </div>

                    <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-[2.87%] lg:py-20">
                        {steps.map((step) => (
                            <li
                                key={step.title}
                                className={cn(
                                    "relative flex min-h-52 flex-col justify-between gap-6 rounded-2xl border border-border p-6 lg:aspect-square lg:min-h-0 lg:border-0 lg:p-[3.5%]",
                                    step.className,
                                )}
                            >
                                <svg
                                    aria-hidden="true"
                                    viewBox={`0 0 ${SIZE} ${SIZE}`}
                                    className="absolute inset-0 hidden size-full overflow-visible lg:block"
                                >
                                    <path
                                        d={step.path}
                                        vectorEffect="non-scaling-stroke"
                                        strokeWidth={1.5}
                                        className="fill-background stroke-muted-foreground/60"
                                    />
                                </svg>
                                <h3 className="relative text-xl font-medium text-foreground tracking-tight lg:px-3 lg:pt-3 lg:text-lg xl:text-xl">
                                    {step.title}
                                </h3>
                                <p className="relative text-sm text-muted-foreground lg:px-3 lg:pb-3 lg:text-xs xl:text-sm">
                                    {step.description}
                                </p>
                            </li>
                        ))}
                    </ol>
                </div>
            </div>
        </section>
    );
};

export default ProcessSection;
