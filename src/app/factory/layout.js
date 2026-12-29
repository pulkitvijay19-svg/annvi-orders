// The ERP workspace now mounts in the root layout, so navigation is shared
// between Factory, Orders, Parties and Tools. Do not mount a second shell.
export default function FactoryLayout({children}) {
  return children;
}
