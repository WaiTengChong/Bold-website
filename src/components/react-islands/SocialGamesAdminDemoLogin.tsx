import { useState } from "react";
import { sgAdminDemoLogin } from "@/lib/sg-admin-demo-auth";
import { sgAdminDemoHref } from "@/lib/sg-admin-demo-nav";
import { Button, Card, Input, Label, AdminShell, AdminMain, AdminContent, AdminTopBar } from "@/components/ui/admin-primitives";

export default function SocialGamesAdminDemoLogin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <AdminShell>
      <AdminMain>
        <AdminTopBar title="Social Games — Administrator sign-in" />
        <AdminContent>
          <Card className="mx-auto max-w-md p-6">
            <p className="mb-2 text-sm font-medium text-zinc-800">Static demo</p>
            <p className="mb-4 text-sm text-zinc-600">
              Owner walkthrough with sample data only — no API calls. Use the same UAT administrator account documented in{" "}
              <code className="rounded bg-zinc-100 px-1 text-xs">api/README.md</code>.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                const res = sgAdminDemoLogin(username, password);
                if (!res.ok) {
                  setError(res.error);
                  return;
                }
                window.location.href = sgAdminDemoHref("dashboard");
              }}
              className="space-y-3"
            >
              <div>
                <Label htmlFor="sg-demo-user">Username</Label>
                <Input id="sg-demo-user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
              </div>
              <div>
                <Label htmlFor="sg-demo-pass">Password</Label>
                <Input
                  id="sg-demo-pass"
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
              <Button type="submit" className="w-full">
                Sign in
              </Button>
            </form>
          </Card>
        </AdminContent>
      </AdminMain>
    </AdminShell>
  );
}