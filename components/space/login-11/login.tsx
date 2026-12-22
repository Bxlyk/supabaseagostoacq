"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
} from "motion/react";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  GlassCube,
  GlassyMascot,
  ShowcasePanel,
  easeOut,
  type Mood,
} from "@/components/space/login-11/glassy-motion";
import { InterferenceRibbons } from "@/components/space/login-11/interference-ribbons";

type Step = "login" | "otp";
type Side = "left" | "right";
type Verify = "idle" | "verifying" | "verified";

const OTP_LENGTH = 4;
const DEMO_CODE = "1234";

const linkClass =
  "relative inline-block font-medium text-foreground after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-bottom-left after:scale-x-0 after:bg-foreground after:transition-transform after:duration-300 hover:after:scale-x-100";

const inputClass = "h-12 border-0 bg-muted shadow-none dark:bg-muted";

const stepMotion = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.35, ease: easeOut },
};

const LoginForm = () => {
  const reduce = useReducedMotion();
  const [step, setStep] = useState<Step>("login");
  const [side, setSide] = useState<Side>("left");
  const [loggingIn, setLoggingIn] = useState(false);
  const [verify, setVerify] = useState<Verify>("idle");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [mood, setMood] = useState<Mood>({ type: "idle", id: 0 });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const shake = useAnimationControls();

  const react = (type: Mood["type"]) =>
    setMood((prev) => ({ type, id: prev.id + 1 }));

  const later = (callback: () => void, delay: number) => {
    timers.current.push(setTimeout(callback, delay));
  };

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Sign in: spinner, then the OTP step, then the mascot jumps across.
  const onLogin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setEmail(String(data.get("email") ?? ""));
    setLoggingIn(true);
    later(() => setStep("otp"), 1000);
    later(() => {
      setSide("right");
      react("jump");
    }, 1700);
  };

  const onVerify = () => {
    setVerify("verifying");
    later(() => {
      if (code === DEMO_CODE) {
        setVerify("verified");
        react("yay");
      } else {
        setVerify("idle");
        setError(`That code is incorrect. Try ${DEMO_CODE}.`);
        setCode("");
        react("nope");
        if (!reduce) {
          shake.start({
            x: [0, -5, 5, -3, 3, 0],
            transition: { duration: 0.5, ease: "easeOut" },
          });
        }
      }
    }, 1000);
  };

  const reset = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setCode("");
    setError("");
    setVerify("idle");
    setLoggingIn(false);
    setStep("login");
    setSide("left");
    react("jump");
  };

  const mascot = <GlassyMascot mood={mood} entrance={side === "left"} />;

  return (
    <section className="relative flex min-h-screen w-full bg-neutral-950 p-8">
      {/* The left panel is transparent, so it shows this same animation. */}
      <InterferenceRibbons />

      <div className="relative grid w-full flex-1 lg:grid-cols-2">
        <ShowcasePanel
          eyebrow="A wise quote"
          title="Get Everything You Want"
          description="You can get everything you want if you work hard, trust the process, and stick to the plan."
        >
          {side === "left" && mascot}
        </ShowcasePanel>

        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-background p-6 lg:rounded-l-none sm:px-12 sm:py-8 max-lg:mt-2">
          <div className="relative flex w-full flex-1 flex-col items-center justify-center gap-4">
            {/* Right slot: space is held for the mascot while on the OTP step */}
            {step === "otp" && (
              <div className="relative flex h-28 w-full items-center justify-center">
                {side === "right" && (
                  <>
                    {mascot}
                    <motion.span
                      className="absolute -top-4 z-10 rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground shadow-md"
                      initial={
                        reduce ? false : { opacity: 0, scale: 0.6, y: 8 }
                      }
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 140,
                        damping: 20,
                        delay: 0.5,
                      }}
                    >
                      {verify === "verified" ? "Verified" : "Enter your OTP"}
                    </motion.span>
                  </>
                )}
              </div>
            )}

            <AnimatePresence mode="popLayout" initial={false}>
              {step === "login" && (
                <motion.div
                  key="login"
                  className="flex w-full max-w-sm flex-col gap-8"
                  {...stepMotion}
                >
                  <motion.div
                    className="flex flex-col items-center gap-5 text-center"
                    animate={{ opacity: loggingIn ? 0.5 : 1 }}
                    transition={{ duration: 0.4 }}
                  >
                    <a
                      href="#"
                      aria-label="Shadcn Space"
                      className="flex items-center gap-2"
                    >
                      <img
                        src="https://images.shadcnspace.com/assets/logo/logo-icon-black.svg"
                        alt=""
                        width={30}
                        height={30}
                        className="block size-9 dark:hidden"
                      />
                      <img
                        src="https://images.shadcnspace.com/assets/logo/logo-icon-white.svg"
                        alt=""
                        width={30}
                        height={30}
                        className="hidden size-9 dark:block"
                      />
                    </a>
                    <div className="flex flex-col items-center gap-2">
                      <h1 className="text-3xl font-medium text-foreground">
                        Welcome Back
                      </h1>
                      <p className="text-sm text-muted-foreground">
                        Enter your email and password to access your account
                      </p>
                    </div>
                  </motion.div>

                  <form className="flex flex-col gap-6" onSubmit={onLogin}>
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="email" className="text-sm font-normal">
                          Email
                        </Label>
                        <InputGroup className={inputClass}>
                          <InputGroupInput
                            id="email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="Enter your email"
                            required
                          />
                        </InputGroup>
                      </div>

                      <div className="flex flex-col gap-2">
                        <Label
                          htmlFor="password"
                          className="text-sm font-normal"
                        >
                          Password
                        </Label>
                        <InputGroup className={inputClass}>
                          <InputGroupInput
                            id="password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            required
                          />
                          <InputGroupAddon align="inline-end">
                            <InputGroupButton
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={
                                showPassword ? "Hide password" : "Show password"
                              }
                            >
                              {showPassword ? (
                                <EyeOff className="size-4" />
                              ) : (
                                <Eye className="size-4" />
                              )}
                            </InputGroupButton>
                          </InputGroupAddon>
                        </InputGroup>
                      </div>

                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-3">
                          <Checkbox
                            id="remember"
                            className="cursor-pointer dark:bg-background"
                          />
                          <Label
                            htmlFor="remember"
                            className="cursor-pointer text-sm font-normal text-muted-foreground"
                          >
                            Remember me
                          </Label>
                        </div>
                        <a href="#" className={`${linkClass} text-sm`}>
                          Forgot Password
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3">
                      <Button
                        type="submit"
                        disabled={loggingIn}
                        className="h-12 w-full cursor-pointer text-base gap-2 px-4 hover:bg-primary/80 disabled:opacity-100"
                      >
                        {loggingIn ? (
                          <>
                            <Loader2 className="size-4 animate-spin" />
                            Signing in
                          </>
                        ) : (
                          "Sign In"
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        type="button"
                        className="h-12 text-base w-full cursor-pointer gap-3 dark:bg-transparent"
                      >
                        <img
                          src="https://images.shadcnspace.com/assets/svgs/icon-google.svg"
                          alt=""
                          width={16}
                          height={16}
                          className="size-4"
                        />
                        Sign In with Google
                      </Button>
                    </div>
                  </form>
                </motion.div>
              )}

              {step === "otp" && (
                <motion.div
                  key="otp"
                  className="flex w-full max-w-sm flex-col gap-8"
                  {...stepMotion}
                >
                  <div className="flex flex-col items-center gap-2 text-center">
                    <h1 className="text-3xl font-medium text-foreground">
                      {verify === "verified"
                        ? "Successfully verified"
                        : "Check your email"}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      {verify === "verified" ? (
                        <>
                          Your email{" "}
                          <span className="font-medium text-foreground">
                            {email || "address"}
                          </span>{" "}
                          has been verified. Your account is ready to use.
                        </>
                      ) : (
                        <>
                          We sent a 4 digit code to{" "}
                          <span className="font-medium text-foreground">
                            {email || "your email"}
                          </span>
                          . Enter it below to continue.
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    <AnimatePresence mode="wait" initial={false}>
                      {verify === "verified" ? (
                        <GlassCube key="cube" />
                      ) : (
                        <motion.div
                          key="otp"
                          className="flex h-16 items-center justify-center"
                          exit={{ opacity: 0, scale: 0.6 }}
                          animate={shake}
                        >
                          <InputOTP
                            maxLength={OTP_LENGTH}
                            value={code}
                            disabled={verify === "verifying"}
                            onChange={(value) => {
                              if (value.length > code.length) react("type");
                              setCode(value);
                              setError("");
                            }}
                            autoFocus
                            aria-label="One time password"
                          >
                            <InputOTPGroup className="gap-3">
                              {Array.from(
                                { length: OTP_LENGTH },
                                (_, index) => (
                                  <InputOTPSlot
                                    key={index}
                                    index={index}
                                    className="size-14 rounded-lg border bg-muted text-xl first:rounded-lg last:rounded-lg dark:bg-muted"
                                  />
                                ),
                              )}
                            </InputOTPGroup>
                          </InputOTP>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <p
                      role="status"
                      className="min-h-5 text-center text-sm text-destructive"
                    >
                      {error}
                    </p>
                  </div>

                  <div className="flex flex-col gap-4">
                    <Button
                      type="button"
                      onClick={onVerify}
                      disabled={code.length < OTP_LENGTH || verify !== "idle"}
                      className={`h-12 w-full text-base cursor-pointer gap-2 px-4 transition-colors duration-500 disabled:opacity-100 ${verify === "verified" ? "hover:bg-primary" : verify === "idle" && code.length < OTP_LENGTH ? "disabled:bg-muted disabled:text-muted-foreground" : "hover:bg-primary/80"}`}
                    >
                      {verify === "verifying" && (
                        <>
                          <Loader2 className="size-4 animate-spin" />
                          Verifying
                        </>
                      )}
                      {verify === "verified" && (
                        <>
                          <Check className="size-4" />
                          Verified
                        </>
                      )}
                      {verify === "idle" && "Verify & continue"}
                    </Button>
                    <p className="text-center text-sm text-muted-foreground">
                      {verify === "verified" ? "Not you? " : "Wrong email? "}
                      <button
                        type="button"
                        onClick={reset}
                        className={`${linkClass} cursor-pointer`}
                      >
                        {verify === "verified" ? "Back to sign in" : "Go back"}
                      </button>
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <p
            className={`text-center text-sm text-muted-foreground ${step === "login" ? "" : "invisible"}`}
          >
            Don&apos;t have an account?{" "}
            <a href="#" className={linkClass}>
              Sign Up
            </a>
          </p>
        </div>
      </div>
    </section>
  );
};

export default LoginForm;
