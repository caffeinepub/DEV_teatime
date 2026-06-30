import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Coffee, LogIn, LogOut, Mail, Plus, Trash2, Users } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Toaster } from "@/components/ui/sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useAddFriend,
  useListFriends,
  useRemoveFriend,
  useSendTeaTime,
  useSetAccessToken,
} from "@/hooks/useQueries";
import {
  OAUTH_ERROR_MESSAGES,
  type OAuthError,
  disconnectGmail,
  getStoredAccessToken,
  handleOAuthRedirect,
  startGoogleOAuth,
} from "@/lib/google-oauth";

/** Configured sender email surfaced in the Connect panel. */
const SENDER_EMAIL = "ggreif@gmail.com";

/** Fixed, non-editable tea-time invitation message (sent to all friends). */
const TEA_MESSAGE = "Tea time! Come join me for tea";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

/** The always-active primary CTA — never disabled, logs errors to console. */
function TeaTimeButton() {
  const sendTeaTime = useSendTeaTime();
  const setAccessToken = useSetAccessToken();
  const { identity } = useInternetIdentity();
  const { data: friends = [] } = useListFriends();
  const friendCount = friends.length;

  const handleSend = () => {
    const principal = identity?.getPrincipal().toText() ?? "";

    // Ensure a fresh Gmail token is registered with the backend before sending.
    // If no token is available, the send still proceeds — the backend will
    // return #err and we log it to the console (no blocking confirmation).
    const refresh = async (): Promise<void> => {
      const token = getStoredAccessToken(principal);
      if (token) {
        try {
          await setAccessToken.mutateAsync(token);
        } catch (error) {
          console.error("[TeaTime] setAccessToken threw:", error);
        }
      }
    };

    refresh().finally(() => {
      sendTeaTime.mutate(undefined, {
        onSuccess: (result) => {
          if (result.__kind__ === "ok") {
            toast.success("Tea time sent!", {
              description:
                friendCount > 0
                  ? `Your invitation is on its way to ${friendCount} friend${friendCount === 1 ? "" : "s"}.`
                  : "Your invitation has been dispatched.",
            });
          } else {
            // Backend-reported error — log to console, no blocking dialog.
            console.error("[TeaTime] sendTeaTime returned error:", result.err);
            toast.error("Couldn't send the invites", {
              description:
                "Something went wrong on the way to the kettle. Details logged to console.",
            });
          }
        },
        onError: (error) => {
          console.error("[TeaTime] sendTeaTime threw:", error);
          toast.error("Couldn't send the invites", {
            description: "Details logged to console.",
          });
        },
      });
    });
  };

  return (
    <Button
      data-ocid="teatime.primary_button"
      onClick={handleSend}
      size="lg"
      className="bg-gradient-primary h-12 gap-2 rounded-full px-6 font-display text-base font-semibold text-primary-foreground shadow-elevated transition-smooth hover:shadow-elevated hover:brightness-105 active:scale-[0.98]"
    >
      <Coffee className="size-5" aria-hidden="true" />
      Tea time
    </Button>
  );
}

/** Friendly landing prompt shown to unauthenticated users. */
function ConnectPrompt() {
  const { login, isLoggingIn } = useInternetIdentity();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="mx-auto flex max-w-xl flex-col items-center gap-6 rounded-[1.75rem] border border-border bg-card px-8 py-14 text-center shadow-soft"
    >
      <div className="relative flex size-24 items-center justify-center">
        <img
          src="/assets/generated/tea-cup-hero-transparent.dim_1024x1024.png"
          alt="A warm porcelain teacup with rising steam"
          className="size-24 rounded-full object-cover"
        />
      </div>
      <div className="space-y-2">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          Let&rsquo;s put the kettle on
        </h2>
        <p className="text-muted-foreground">
          Connect with Internet Identity to manage your friends and send a warm
          tea-time invitation in a single click.
        </p>
      </div>
      <Button
        data-ocid="connect.login_button"
        onClick={login}
        disabled={isLoggingIn}
        size="lg"
        className="bg-gradient-primary h-12 gap-2 rounded-full px-7 font-display text-base font-semibold text-primary-foreground shadow-elevated transition-smooth hover:brightness-105 active:scale-[0.98]"
      >
        <LogIn className="size-5" aria-hidden="true" />
        {isLoggingIn ? "Connecting…" : "Connect to begin"}
      </Button>
    </motion.div>
  );
}

/** Connect panel — II principal, Gmail connection, sender email, login/logout. */
function ConnectPanel({
  oauthError,
  onClearOauthError,
}: {
  oauthError: OAuthError | null;
  onClearOauthError: () => void;
}) {
  const { isAuthenticated, identity, login, clear, isLoggingIn } =
    useInternetIdentity();

  const principal = identity?.getPrincipal().toText() ?? "";

  // Gmail connection status is reactive to a bump counter so the UI updates
  // immediately after a successful OAuth redirect or manual disconnect.
  const [gmailBump, setGmailBump] = useState(0);
  const gmailConnected =
    principal.length > 0 && getStoredAccessToken(principal) !== null;

  // gmailBump is read here so the linter treats it as used.
  void gmailBump;

  const handleConnectGmail = async () => {
    if (!principal) return;
    onClearOauthError();
    try {
      await startGoogleOAuth(principal);
    } catch (error) {
      console.error("[TeaTime] startGoogleOAuth threw:", error);
      toast.error("Couldn't start Gmail connection", {
        description: "Details logged to console.",
      });
    }
  };

  const handleDisconnectGmail = () => {
    if (!principal) return;
    disconnectGmail(principal);
    onClearOauthError();
    setGmailBump((n) => n + 1);
    toast.success("Gmail disconnected", {
      description: "Reconnect any time to resume sending invitations.",
    });
  };

  return (
    <Card className="rounded-[1.5rem] border-border shadow-soft">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
              <Mail className="size-4" aria-hidden="true" />
            </span>
            <CardTitle className="font-display text-xl font-semibold">
              Connect
            </CardTitle>
          </div>
          <Badge
            data-ocid="connect.status"
            variant="secondary"
            className={
              isAuthenticated
                ? "border-transparent bg-accent/15 text-accent-foreground"
                : ""
            }
          >
            <span
              className={`size-1.5 rounded-full ${isAuthenticated ? "bg-accent" : "bg-muted-foreground/60"}`}
              aria-hidden="true"
            />
            {isAuthenticated ? "Connected" : "Not connected"}
          </Badge>
        </div>
        <CardDescription>
          Your Internet Identity session and the address your invites are sent
          from.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Internet Identity principal
          </p>
          {isAuthenticated ? (
            <p
              data-ocid="connect.principal"
              className="break-all rounded-lg bg-muted px-3 py-2.5 font-mono text-xs text-foreground"
            >
              {principal}
            </p>
          ) : (
            <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
              Not signed in.
            </p>
          )}
        </div>

        <Separator />

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Gmail
            </p>
            <Badge
              data-ocid="connect.gmail_status"
              variant="secondary"
              className={
                gmailConnected
                  ? "border-transparent bg-accent/15 text-accent-foreground"
                  : ""
              }
            >
              <span
                className={`size-1.5 rounded-full ${gmailConnected ? "bg-accent" : "bg-muted-foreground/60"}`}
                aria-hidden="true"
              />
              {gmailConnected ? "Connected" : "Not connected"}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Connect a Google account so TeaTime! can send your invitations
            through Gmail.
          </p>

          {oauthError ? (
            <div
              data-ocid="connect.gmail_error_state"
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
            >
              <span
                className="mt-0.5 size-2 shrink-0 rounded-full bg-destructive"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-medium">Couldn&rsquo;t connect Gmail</p>
                <p>{OAUTH_ERROR_MESSAGES[oauthError]}</p>
              </div>
            </div>
          ) : null}

          {gmailConnected ? (
            <Button
              data-ocid="connect.gmail_disconnect_button"
              onClick={handleDisconnectGmail}
              variant="outline"
              className="w-full gap-2 rounded-full transition-smooth"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Disconnect Gmail
            </Button>
          ) : (
            <Button
              data-ocid="connect.gmail_connect_button"
              onClick={handleConnectGmail}
              disabled={!isAuthenticated}
              className="w-full gap-2 rounded-full transition-smooth"
            >
              <Mail className="size-4" aria-hidden="true" />
              Connect Gmail
            </Button>
          )}
        </div>

        <Separator />

        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Sender email
          </p>
          <p
            data-ocid="connect.sender_email"
            className="flex items-center gap-2 font-mono text-sm text-foreground"
          >
            <span
              className="size-1.5 rounded-full bg-accent"
              aria-hidden="true"
            />
            {SENDER_EMAIL}
          </p>
        </div>

        <Separator />

        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Invitation message
          </p>
          <p className="rounded-lg border border-dashed border-border bg-muted/50 px-3 py-2.5 text-sm italic text-foreground">
            &ldquo;{TEA_MESSAGE}&rdquo;
          </p>
        </div>

        <div className="pt-1">
          {isAuthenticated ? (
            <Button
              data-ocid="connect.logout_button"
              onClick={clear}
              variant="outline"
              className="w-full gap-2 rounded-full transition-smooth"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Disconnect
            </Button>
          ) : (
            <Button
              data-ocid="connect.login_button"
              onClick={login}
              disabled={isLoggingIn}
              className="w-full gap-2 rounded-full transition-smooth"
            >
              <LogIn className="size-4" aria-hidden="true" />
              {isLoggingIn ? "Connecting…" : "Connect with Internet Identity"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Friends panel — list of emails, add input, remove control, empty state. */
function FriendsPanel() {
  const { data: friends = [], isLoading } = useListFriends();
  const addFriend = useAddFriend();
  const removeFriend = useRemoveFriend();

  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);

  const trimmed = email.trim();
  const valid = trimmed.length > 0 && isEmail(trimmed);
  const duplicate = friends.some(
    (f) => f.toLowerCase() === trimmed.toLowerCase(),
  );
  const showError = touched && trimmed.length > 0 && (!valid || duplicate);
  const errorMessage = duplicate
    ? "That email is already on your list."
    : "Please enter a valid email address.";

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid || duplicate) return;
    addFriend.mutate(trimmed, {
      onSuccess: () => {
        setEmail("");
        setTouched(false);
        toast.success("Friend added", {
          description: `${trimmed} is on your tea-time list.`,
        });
      },
      onError: (error) => {
        console.error("[TeaTime] addFriend threw:", error);
        toast.error("Couldn't add friend", {
          description: "Details logged to console.",
        });
      },
    });
  };

  const handleRemove = (friend: string) => {
    removeFriend.mutate(friend, {
      onSuccess: () => {
        toast.success("Friend removed", {
          description: `${friend} won't receive your next invite.`,
        });
      },
      onError: (error) => {
        console.error("[TeaTime] removeFriend threw:", error);
        toast.error("Couldn't remove friend", {
          description: "Details logged to console.",
        });
      },
    });
  };

  return (
    <Card className="rounded-[1.5rem] border-border shadow-soft">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
              <Users className="size-4" aria-hidden="true" />
            </span>
            <CardTitle className="font-display text-xl font-semibold">
              Friends
            </CardTitle>
          </div>
          <Badge data-ocid="friends.count" variant="secondary">
            {friends.length} {friends.length === 1 ? "friend" : "friends"}
          </Badge>
        </div>
        <CardDescription>
          Add the email addresses you&rsquo;d like to invite to tea.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <form onSubmit={handleAdd} className="space-y-2" noValidate>
          <div className="flex gap-2">
            <Input
              data-ocid="friends.input"
              type="email"
              inputMode="email"
              placeholder="friend@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={showError}
              aria-label="Friend email address"
              className="h-11 flex-1 rounded-full"
            />
            <Button
              data-ocid="friends.add_button"
              type="submit"
              disabled={addFriend.isPending}
              className="h-11 shrink-0 gap-2 rounded-full px-5 transition-smooth"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add
            </Button>
          </div>
          {showError ? (
            <p
              data-ocid="friends.input.field_error"
              role="alert"
              className="px-1 text-sm text-destructive"
            >
              {errorMessage}
            </p>
          ) : null}
        </form>

        <Separator />

        {isLoading ? (
          <ul className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <li
                key={i}
                className="h-11 animate-pulse rounded-full bg-muted"
              />
            ))}
          </ul>
        ) : friends.length === 0 ? (
          <div
            data-ocid="friends.empty_state"
            className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center"
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
              <Mail className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-display text-lg font-medium text-foreground">
                No friends yet
              </p>
              <p className="text-sm text-muted-foreground">
                Add your first friend&rsquo;s email above to start sending
                tea-time invitations.
              </p>
            </div>
          </div>
        ) : (
          <ul data-ocid="friends.list" className="space-y-2">
            {friends.map((friend, index) => (
              <li
                key={friend}
                data-ocid={`friends.item.${index + 1}`}
                className="group flex items-center gap-3 rounded-full border border-border bg-background px-4 py-2.5 transition-smooth hover:border-primary/30 hover:bg-muted/40"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  <Mail className="size-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 truncate font-mono text-sm text-foreground">
                  {friend}
                </span>
                <Button
                  data-ocid={`friends.delete_button.${index + 1}`}
                  onClick={() => handleRemove(friend)}
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${friend}`}
                  className="size-8 shrink-0 rounded-full text-muted-foreground transition-smooth hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default function App() {
  const { isAuthenticated, isInitializing, identity } = useInternetIdentity();
  const setAccessToken = useSetAccessToken();
  const [oauthError, setOauthError] = useState<OAuthError | null>(null);

  const principal = identity?.getPrincipal().toText() ?? "";

  // Handle the OAuth redirect on page load — runs whenever the URL carries
  // ?code=...&state=... after Google redirects back. This is lifted to the App
  // level so it runs regardless of which tab is currently active (the Connect
  // tab may not be mounted when the redirect lands).
  // biome-ignore lint/correctness/useExhaustiveDependencies: redirect handling should run once per principal change, not on every setAccessToken identity change
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await handleOAuthRedirect();
      if (cancelled) return;
      if (result.error) {
        setOauthError(result.error);
        toast.error("Couldn't connect Gmail", {
          description: OAUTH_ERROR_MESSAGES[result.error],
        });
        return;
      }
      if (!result.principal) return;
      // Only register the token if the current session matches the principal
      // that started the flow.
      if (result.principal !== principal) return;
      const token = getStoredAccessToken(result.principal);
      if (!token) return;
      try {
        await setAccessToken.mutateAsync(token);
        toast.success("Gmail connected", {
          description: "Your tea-time invitations can now be sent.",
        });
      } catch (error) {
        console.error("[TeaTime] setAccessToken after OAuth threw:", error);
        toast.error("Gmail token not stored", {
          description: "Details logged to console.",
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [principal]);

  return (
    <Layout action={isAuthenticated ? <TeaTimeButton /> : null}>
      <Toaster position="top-center" richColors closeButton />

      {isInitializing ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="size-10 animate-pulse rounded-full bg-primary/20" />
        </div>
      ) : !isAuthenticated ? (
        <ConnectPrompt />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="space-y-6"
        >
          <Tabs defaultValue="friends" className="gap-5">
            <div className="sticky top-[4.5rem] z-20 -mx-1 px-1 pt-1">
              <TabsList
                data-ocid="teatime.tabs"
                aria-label="TeaTime sections"
                className="h-auto w-full gap-1 rounded-full border border-border bg-card p-1.5 shadow-soft sm:w-fit"
              >
                <TabsTrigger
                  data-ocid="teatime.tab.friends"
                  value="friends"
                  className="h-11 gap-2 rounded-full px-5 font-display text-sm font-semibold data-[state=active]:bg-gradient-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-soft"
                >
                  <Users className="size-4" aria-hidden="true" />
                  Friends
                </TabsTrigger>
                <TabsTrigger
                  data-ocid="teatime.tab.connect"
                  value="connect"
                  className="h-11 gap-2 rounded-full px-5 font-display text-sm font-semibold data-[state=active]:bg-gradient-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-soft"
                >
                  <Mail className="size-4" aria-hidden="true" />
                  Connect Gmail
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="friends">
              <FriendsPanel />
            </TabsContent>
            <TabsContent value="connect">
              <ConnectPanel
                oauthError={oauthError}
                onClearOauthError={() => setOauthError(null)}
              />
            </TabsContent>
          </Tabs>
        </motion.div>
      )}
    </Layout>
  );
}
