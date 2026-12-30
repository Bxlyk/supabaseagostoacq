"use client";

import Link from "next/link";
import { CircleCheck, Lock } from "lucide-react";
import { motion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Art } from "@/components/space/kit/art";

export type Course = { href: string; title: string; summary: string | null; kind: string; tags: string[]; done: boolean; locked: boolean; premium: boolean };

const fade = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } };

/** Promoted `widget-03`: course preview card. */
export function CourseCard({ course, index }: { course: Course; index: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: "easeOut", delay: Math.min(index, 6) * 0.06 }} className="w-full">
      <Link href={course.href} className="block h-full rounded-3xl">
        <Card className="h-full w-full gap-0 overflow-hidden rounded-3xl border border-border p-0 transition-shadow hover:shadow-lg">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, delay: 0.1 }} className="relative">
            <Art name="course" width={500} height={220} className="h-36 w-full rounded-t-3xl object-cover" />
            <Badge className="absolute top-3 left-3 bg-background text-foreground">{course.kind}</Badge>
            {course.done && <CircleCheck aria-label="Completed" className="absolute top-3 right-3 size-6 rounded-full bg-background text-mint-ink" />}
            {course.premium && (
              <Badge className="absolute bottom-3 left-3 bg-ink text-white">
                {course.locked && <Lock />} Premium
              </Badge>
            )}
          </motion.div>
          <CardContent className="p-6 pt-5">
            <motion.div initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: 0.15 } } }}>
              <motion.h3 variants={fade} transition={{ duration: 0.4 }} className="text-lg font-semibold text-foreground">
                {course.title}
              </motion.h3>
              {course.summary && (
                <motion.p variants={fade} transition={{ duration: 0.45 }} className="mt-2 line-clamp-3 text-sm font-medium text-muted-foreground">
                  {course.summary}
                </motion.p>
              )}
            </motion.div>
            {course.tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {course.tags.slice(0, 4).map((t) => (
                  <Badge key={t} variant="secondary">
                    {t}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </Link>
    </motion.div>
  );
}
