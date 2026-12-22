import { AuthFrame } from "@/components/space/login-11/auth-frame";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return <AuthFrame>{children}</AuthFrame>;
}
