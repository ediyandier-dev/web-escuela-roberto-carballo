import { sb, friendly } from "../../lib/supabase";
import { toAppUser, type AppUser } from "../../helpers/useAuth";

export type InputType = { displayName: string; email: string; currentPassword: string; newPassword?: string };
export type OutputType = { user: AppUser; emailPending: boolean };

export const postUpdateAccount = async (input: InputType): Promise<OutputType> => {
  const { data: cur } = await sb.auth.getUser();
  if (!cur.user?.email) throw new Error("Tu sesión ha caducado. Vuelve a entrar.");
  const check = await sb.auth.signInWithPassword({ email: cur.user.email, password: input.currentPassword });
  if (check.error) throw new Error("La contraseña actual no es correcta");
  if (input.newPassword && input.newPassword.length < 8) throw new Error("La nueva contraseña necesita al menos 8 caracteres");
  const email = input.email.trim().toLowerCase();
  const changeEmail = email !== "" && email !== cur.user.email.toLowerCase();
  const { data, error } = await sb.auth.updateUser({
    data: { display_name: input.displayName.trim() },
    ...(changeEmail ? { email } : {}),
    ...(input.newPassword ? { password: input.newPassword } : {}),
  });
  if (error) throw friendly(error);
  return { user: toAppUser(data.user), emailPending: changeEmail && data.user.email?.toLowerCase() !== email };
};
