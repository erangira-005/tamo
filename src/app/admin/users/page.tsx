import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";

export const metadata = { title: "Users" };

export default async function AdminUsersPage() {
  const supabase = await createClient();
  const [{ data: users }, { data: campaigns }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, role, created_at").order("created_at", { ascending: false }).limit(500),
    supabase.from("campaigns").select("owner_id"),
  ]);
  const counts = new Map<string, number>();
  for (const c of campaigns ?? []) counts.set(c.owner_id, (counts.get(c.owner_id) ?? 0) + 1);
  return (
    <>
      <h1 className="text-3xl font-extrabold text-primary-dark">Users</h1>
      <p className="mt-1 mb-6 text-muted">Admin roles are granted in the database only (see DATABASE.md) — never through the app.</p>
      <Card>
        <Table>
          <thead><tr><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th>Campaigns</Th><Th>Joined</Th></tr></thead>
          <tbody>
            {(users ?? []).map((u) => (
              <tr key={u.id}>
                <Td className="font-semibold">{u.full_name}</Td>
                <Td className="text-muted">{u.email}</Td>
                <Td><Badge tone={u.role === "admin" ? "gold" : "neutral"}>{u.role}</Badge></Td>
                <Td>{counts.get(u.id) ?? 0}</Td>
                <Td className="text-muted">{formatDate(u.created_at)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </>
  );
}
