import { findSetupProfile, workspaceSetupProfiles } from "@/modules/enterprise/domain/workspace-setup";
import { startEnterpriseWorkspace } from "../plans/start-workspace";

export function WorkspaceSetupForm({ plan, partner }: { plan: string; partner?: string }) {
  return (
    <form className="workspace-setup-form" action={startEnterpriseWorkspace}>
      <input type="hidden" name="plan" value={plan} />
      <label htmlFor="enterprise-setup-partner">What type of client are you setting up?</label>
      <select id="enterprise-setup-partner" name="partner" required defaultValue={findSetupProfile(partner) ?? ""}>
        <option value="" disabled>Choose your client type</option>
        {Object.entries(workspaceSetupProfiles).map(([id, guide]) => <option key={id} value={id}>{guide.label}</option>)}
      </select>
      <button className="developer-primary" type="submit">Set up my workspace</button>
    </form>
  );
}
