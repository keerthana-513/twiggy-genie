"use client";
import { usePathname } from "next/navigation";

export async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401) location.href = "/";
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Server error. Try again.");
  return data;
}

// First match wins. To use a real photo, save it as public/food/<key>.jpg
const FOOD: [string, string, RegExp][] = [
  ["biryani", "🍛", /biryani|pulao/], ["pizza", "🍕", /pizza|italian/], ["burger", "🍔", /burger|american/],
  ["dosa", "🥞", /dosa|uttapam|south indian/], ["idli", "🍚", /idli|vada|rice|pongal/], ["noodles", "🍜", /noodle|ramen|hakka|chinese/],
  ["momos", "🥟", /momo|dumpling|dim sum/], ["icecream", "🍨", /ice cream|kulfi|sundae/], ["dessert", "🍰", /cake|jamun|halwa|brownie|dessert|kheer|rasmalai/],
  ["drink", "🥤", /lassi|juice|shake|coffee|tea|soda|cooler|drink/], ["bread", "🫓", /naan|roti|paratha|kulcha/], ["chicken", "🍗", /chicken|kebab|tikka/],
  ["fish", "🐟", /fish|prawn|seafood/], ["salad", "🥗", /salad|healthy/], ["curry", "🍲", /curry|paneer|dal|masala|north indian/],
];

export function Pic({ name }: { name: string }) {
  const [key, icon] = FOOD.find(([, , re]) => re.test(name.toLowerCase())) ?? ["food", "🍽️"];
  return (
    <div className="pic" aria-hidden="true">
      <span>{icon}</span>
      <img key={key} src={`/food/${key}.jpg`} alt="" ref={(el) => { if (el?.complete && !el.naturalWidth) el.hidden = true; }}
        onError={(e) => { e.currentTarget.hidden = true; }} />
    </div>
  );
}

export function Nav() {
  const path = usePathname();
  return (
    <nav>
      <strong>Twiggy Genie</strong>
      {[["/menu", "Order food"], ["/genie", "Ask Genie"], ["/orders", "My orders"], ["/", "Profile"]].map(([href, label]) => (
        <a key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</a>
      ))}
    </nav>
  );
}
