import { signIn } from "@/lib/auth";
import { Button } from "./Button";
import { cn } from "@/lib/cn";

interface Props {
  variant?: "primary" | "secondary";
  size?: "sm" | "md";
  className?: string;
  children: React.ReactNode;
}

export function SignInButton({ variant = "primary", size = "md", className, children }: Props) {
  return (
    <form
      action={async () => {
        "use server";
        await signIn("google", { redirectTo: "/" });
      }}
    >
      <Button type="submit" variant={variant} size={size} className={cn(className)}>
        {children}
      </Button>
    </form>
  );
}
