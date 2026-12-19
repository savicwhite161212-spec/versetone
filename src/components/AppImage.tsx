"use client";

import Image, { type ImageProps } from "next/image";

type AppImageProps = Omit<ImageProps, "src" | "alt" | "unoptimized"> & {
  src: string;
  alt: string;
};

export function AppImage({
  src,
  alt,
  loading = "lazy",
  decoding = "async",
  ...props
}: AppImageProps) {
  // Avatar and attachment sources may be data URLs or arbitrary hosts.
  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      unoptimized
    />
  );
}
