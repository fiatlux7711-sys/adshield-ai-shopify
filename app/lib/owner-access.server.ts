type VerifiedShopifyContext = {
  session: { shop: string };
  sessionToken?: { sub?: string; dest?: string };
};

// Invoke only on the result of authenticate.admin(), never on caller-supplied claims.
export function canViewOwnerExperience(context: VerifiedShopifyContext): boolean {
  const ownerShop = process.env.ADSHIELD_OWNER_SHOP?.trim().toLowerCase();
  const ownerUser = process.env.ADSHIELD_OWNER_USER_ID?.trim();
  if (!ownerShop || !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(ownerShop)
    || !ownerUser || !/^\d+$/.test(ownerUser)) return false;
  if (context.session.shop !== ownerShop || context.sessionToken?.sub !== ownerUser) return false;
  return context.sessionToken.dest === `https://${ownerShop}`
    || context.sessionToken.dest === `https://${ownerShop}/`;
}
