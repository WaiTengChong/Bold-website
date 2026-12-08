import { useState } from "react";
import { sgAdminLogin } from "@/lib/sg-api-client";
import { Button, Card, Input, Label, AdminShell, AdminMain, AdminContent, AdminTopBar } from "@/components/ui/admin-primitives";
import { withBase } from "@/lib/utils";

export default function SocialGamesAdminLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <AdminShell>
      <AdminMain>
        <AdminTopBar title="Social Games — Administrator sign-in" />
        <AdminContent>
          <Card className="mx-auto max-w-md p-6">
            <p className="mb-4 text-sm text-zinc-600">Separate entry from BOLD /console. UAT only when API is configured.</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError(null);
                const res = await sgAdminLogin(username, password);
                setBusy(false);
                if (!res.ok) {
                  setError(res.error);
                  return;
                }
                window.location.href = withBase("/social-games-admin");
              }}
              className="space-y-3"
            >
              <div>
                <Label htmlFor="sg-user">Username</Label>
                <Input id="sg-user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
              </div>
              <div>
                <Label htmlFor="sg-pass">Password</Label>
                <Input
                  id="sg-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
              {error ? (
                <p className="text-sm text-red-600" role="alert">
                  {error}
                </p>
              ) : null}
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </Card>
        </AdminContent>
      </AdminMain>
    </AdminShell>
  );
}