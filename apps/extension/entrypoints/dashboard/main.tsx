import { render } from "preact";
import { Hub } from "../../lib/ui";
const root = document.getElementById("app");
if (!root) throw Error("Missing root");
render(<Hub mode="dashboard" />, root);
