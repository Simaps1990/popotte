// Détail d'une commande à régler, commun à la page Dettes et à la fiche popotier :
// les deux écrans doivent montrer exactement la même chose.
interface OrderDebtDetailProps {
  date: string
  amount: number
  items?: Array<{
    quantity: number
    unit_price: number
    product_name?: string
    products?: { name: string } | null
  }> | null
}

const formatPrice = (price: number) => `${price.toFixed(2).replace('.', ',')} €`

export function OrderDebtDetail({ date, amount, items }: OrderDebtDetailProps) {
  return (
    <>
      <div className="flex justify-between items-baseline gap-3">
        <span className="text-sm font-semibold text-gray-700">Commande du {date}</span>
        <span className="text-base font-bold text-red-700 whitespace-nowrap">{formatPrice(amount)}</span>
      </div>
      {items && items.length > 0 ? (
        <ul className="mt-2 space-y-0.5 text-sm text-gray-700">
          {items.map((item, index) => (
            <li key={index} className="flex justify-between gap-3">
              <span>{item.quantity} × {item.product_name || item.products?.name || 'Produit inconnu'}</span>
              <span className="tabular-nums whitespace-nowrap">{formatPrice(item.quantity * (item.unit_price || 0))}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-gray-700">Aucun produit</p>
      )}
    </>
  )
}
