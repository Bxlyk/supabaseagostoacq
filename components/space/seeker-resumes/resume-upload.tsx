"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CloudUpload, FileText, Paperclip, X } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { uploadResume } from "@/lib/actions/resumes";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const ACCEPTED = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
const MAX_MB = 10;

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function sendFile(file: File) {
  const formData = new FormData();
  formData.set("file", file);
  formData.set("title", file.name.replace(/\.[^.]+$/, ""));
  return uploadResume(formData);
}

/** Empty-state `empty-state-07` dropzone for the first resume. */
export function ResumeUploadEmpty() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const [upload, setUpload] = useState<{ name: string; size: number; progress: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startUpload = (files: FileList | File[] | null) => {
    const file = files && "item" in files ? files[0] : files?.[0];
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`${file.name} is larger than ${MAX_MB} MB.`);
      return;
    }
    setError(null);
    setUpload({ name: file.name, size: file.size, progress: 20 });
    startTransition(async () => {
      const result = await sendFile(file);
      setUpload((current) => (current ? { ...current, progress: 100 } : current));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.data.message) toast.info(result.data.message);
      else toast.success("Resume uploaded.");
      router.refresh();
    });
  };

  return (
    <Card className="w-full max-w-lg">
      <CardContent className="flex flex-col gap-4">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            startUpload(event.dataTransfer.files);
          }}
          className={cn("rounded-xl border-2 border-dashed transition-colors", dragging ? "border-primary bg-primary/5" : "border-border")}
        >
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon" className={cn(dragging && "bg-primary/10 text-primary")}>
                <CloudUpload />
              </EmptyMedia>
              <EmptyTitle className="text-base">{dragging ? "Drop to Upload" : "Upload Your First File"}</EmptyTitle>
              <EmptyDescription className="text-sm">
                Drag and drop a resume here, or browse from your computer. PDF, DOCX or text up to {MAX_MB} MB.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={() => inputRef.current?.click()} disabled={pending} className="hover:cursor-pointer gap-1.5">
                <CloudUpload className="size-3.5" />
                Browse files
              </Button>
              <Input
                ref={inputRef}
                type="file"
                accept={ACCEPTED}
                className="sr-only"
                aria-label="Choose files to upload"
                onChange={(event) => {
                  startUpload(event.target.files);
                  event.target.value = "";
                }}
              />
            </EmptyContent>
          </Empty>
        </div>

        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}

        {upload && (
          <ul className="flex flex-col gap-2">
            <li className="flex items-center gap-3 rounded-lg border p-3">
              <FileText className="text-muted-foreground size-5 shrink-0" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{upload.name}</span>
                  <span className="text-muted-foreground shrink-0 text-xs">{upload.progress < 100 ? `${upload.progress}%` : formatSize(upload.size)}</span>
                </div>
                <Progress value={upload.progress} aria-label={`Uploading ${upload.name}`} />
              </div>
              <Button variant="ghost" size="icon-sm" aria-label={`Remove ${upload.name}`} onClick={() => setUpload(null)} className="hover:cursor-pointer">
                <X className="size-4" />
              </Button>
            </li>
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Compact file row from Space `file-upload-09`. */
export function ResumeUploadCompact() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [pending, startTransition] = useTransition();

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    multiple: false,
    noClick: true,
    noKeyboard: true,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "text/plain": [".txt"],
    },
    onDrop: (files) => setFile(files[0] ?? null),
  });

  const submit = () => {
    if (!file) return;
    startTransition(async () => {
      const result = await sendFile(file);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.data.message) toast.info(result.data.message);
      else toast.success("Resume uploaded.");
      setFile(null);
      router.refresh();
    });
  };

  return (
    <div className="w-full max-w-md space-y-2">
      <label className="text-sm font-medium">Resume</label>
      <div
        {...getRootProps()}
        className={cn(
          "flex items-center gap-3 rounded-lg border bg-background p-2 pl-3 transition-colors",
          isDragActive && "border-primary bg-primary/5 ring-3 ring-primary/20",
        )}
      >
        <input {...getInputProps()} />
        {file ? (
          <>
            <FileText className="size-4 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">{formatSize(file.size)}</p>
            </div>
            <Button size="icon" variant="ghost" aria-label="Remove file" className="size-11 shrink-0 cursor-pointer lg:size-8" onClick={() => setFile(null)}>
              <X className="size-4" />
            </Button>
          </>
        ) : (
          <>
            <Paperclip className="size-4 shrink-0 text-muted-foreground" />
            <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{isDragActive ? "Drop your file here" : "No file selected"}</p>
            <Button size="sm" variant="outline" className="shrink-0 cursor-pointer" onClick={open}>
              Browse
            </Button>
          </>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">PDF, DOCX or text up to 10 MB. You can also drag a file in.</p>
        {file && (
          <Button size="sm" disabled={pending} onClick={submit} className="cursor-pointer">
            Upload
          </Button>
        )}
      </div>
    </div>
  );
}
