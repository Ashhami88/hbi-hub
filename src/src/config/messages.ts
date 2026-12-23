export type JobMessage = {
  id: string;
  sender_id: string | null;
  sender_name: string;
  sender_role: "Tenant" | "Pro" | "HBI" | "Former member";
  body: string;
  created_at: string;
  is_mine: boolean;
};
