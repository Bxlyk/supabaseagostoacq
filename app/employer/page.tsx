import { redirect } from "next/navigation";

/** Employer home until the dashboard (work plan C1) lands. */
export default function EmployerHomePage() {
  redirect("/employer/candidates");
}
