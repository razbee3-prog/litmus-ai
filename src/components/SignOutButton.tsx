import { signOut } from "@/lib/auth";

interface Props {
  className?: string;
  ariaLabel: string;
  children: React.ReactNode;
}

export function SignOutButton({ className, ariaLabel, children }: Props) {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/" });
      }}
    >
      <button type="submit" className={className} aria-label={ariaLabel}>
        {children}
      </button>
    </form>
  );
}
