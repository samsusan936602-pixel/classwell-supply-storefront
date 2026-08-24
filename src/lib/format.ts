export const formatMoney = (amount: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);

export const categoryHref = (handle: string) => `/collections/${handle}`;
