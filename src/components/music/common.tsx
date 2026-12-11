import { Music2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlayer } from "./player";

export function Cover({ id, className, rounded = "rounded-xl" }: { id?: string | undefined; className?: string; rounded?: string }) {
  const { covers } = usePlayer();
  const src = id ? covers[id] : undefined;
  return (
    <div className={cn("relative shrink-0 overflow-hidden bg-brand", rounded, className)}>
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Music2 className="h-1/2 w-1/2 text-primary-foreground/80" />
        </div>
      )}
    </div>
  );
}

export function Marquee({ text, className }: { text: string; className?: string }) {
  const long = text.length > 22;
  return (
    <div className={cn("overflow-hidden whitespace-nowrap", className)}>
      {long ? (
        <div className="inline-flex animate-marquee">
          <span className="pr-12">{text}</span>
          <span className="pr-12">{text}</span>
        </div>
      ) : (
        <span>{text}</span>
      )}
    </div>
  );
}

export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}
