"use client";

import { useRef, useState, type DragEvent } from "react";
import Image from "next/image";
import { Upload, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

export interface UploadedImage {
  url: string;
  name: string;
  size: number;
}

interface Props {
  images: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
  maxImages?: number;
}

export function ImageUpload({ images, onChange, maxImages = 8 }: Props) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList) => {
    setError(null);
    setUploading(true);
    const arr = Array.from(files).slice(0, maxImages - images.length);
    const uploaded: UploadedImage[] = [];
    for (const file of arr) {
      const fd = new FormData();
      fd.append("file", file);
      try {
        const resp = await fetch("/api/upload-design", { method: "POST", body: fd });
        const text = await resp.text();
        // Server should always return JSON (success or {error}). If it didn't,
        // surface the actual response status + a snippet so we can debug.
        let json: UploadedImage | { error: string } | null = null;
        try {
          json = JSON.parse(text);
        } catch {
          throw new Error(
            `Upload failed (HTTP ${resp.status}). Server response was not JSON: ${text.slice(0, 200)}`
          );
        }
        if (!resp.ok || (json && "error" in json)) {
          throw new Error(
            json && "error" in json ? json.error : `Upload failed (HTTP ${resp.status})`
          );
        }
        uploaded.push(json as UploadedImage);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed");
        break;
      }
    }
    if (uploaded.length > 0) onChange([...images, ...uploaded]);
    setUploading(false);
  };

  const onPickFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) upload(e.target.files);
    e.target.value = "";
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) upload(e.dataTransfer.files);
  };

  const remove = (url: string) => {
    onChange(images.filter((i) => i.url !== url));
  };

  const canAddMore = images.length < maxImages;

  return (
    <div>
      {images.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((img) => (
            <div
              key={img.url}
              className="group relative aspect-square overflow-hidden rounded-md border border-border bg-surface"
            >
              <Image
                src={img.url}
                alt={img.name}
                fill
                sizes="200px"
                className="object-cover"
              />
              <button
                type="button"
                onClick={() => remove(img.url)}
                className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-background/80 opacity-0 transition-opacity hover:bg-background group-hover:opacity-100"
                aria-label={`Remove ${img.name}`}
              >
                <X className="h-3 w-3" strokeWidth={2.5} />
              </button>
            </div>
          ))}
        </div>
      )}

      {canAddMore && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed bg-surface px-4 py-8 text-center transition-colors hover:bg-surface-hover",
            dragOver
              ? "border-accent bg-accent/[0.04]"
              : "border-border-strong"
          )}
        >
          {uploading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-muted" strokeWidth={2} />
              <p className="mt-2 text-xs text-muted">Uploading…</p>
            </>
          ) : (
            <>
              <Upload className="h-5 w-5 text-muted" strokeWidth={2} />
              <p className="mt-2 text-sm text-foreground">
                Drop images here or click to browse
              </p>
              <p className="mt-0.5 text-xs text-subtle">
                PNG, JPG, WebP, GIF · up to 4.5MB · max {maxImages} screens
              </p>
            </>
          )}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        onChange={onPickFiles}
        className="sr-only"
      />

      {error && (
        <div className="mt-2 rounded-md border border-error/40 bg-error/5 px-3 py-2 text-xs text-error">
          {error}
        </div>
      )}
    </div>
  );
}
