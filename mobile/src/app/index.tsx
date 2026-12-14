import { Redirect } from 'expo-router';

import { useSession } from '@/lib/session';

/** Aiguillage au lancement : serveur → profil → accueil. */
export default function Gate() {
  const { server, accounts, client } = useSession();
  if (!server) return <Redirect href="/connect" />;
  if (client) return <Redirect href="/home" />;
  if (accounts.length) return <Redirect href="/profiles" />;
  return <Redirect href="/login" />;
}
