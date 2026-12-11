import { RequireAuth } from "@/components/RequireAuth";
import { Workspace } from "@/components/workspace/Workspace";

export const metadata = { title: "Workspace — DocLens" };

export default function Page() {
  return (
    <RequireAuth>
      <Workspace />
    </RequireAuth>
  );
}
