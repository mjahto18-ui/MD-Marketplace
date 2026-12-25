"use client";

import { useMemo, useRef, useState } from "react";

// خريطة المشروع - بتقرا ملف Repomix و بترسم الصفحات و الوصلات و الجداول
// حط هيدا الملف بـ app/admin/map/page.jsx

const GROUP_ORDER = [
  "Customer",
  "Admin",
  "Express",
  "Driver",
  "Store Owner",
  "Trader",
  "Taxi",
  "API",
  "Components",
  "Lib",
  "Tables",
];

const GROUP_COLORS = {
  Customer: "#2563eb",
  Admin: "#dc2626",
  Express: "#ea580c",
  Driver: "#16a34a",
  "Store Owner": "#9333ea",
  Trader: "#c026d3",
  Taxi: "#ca8a04",
  API: "#0891b2",
  Components: "#64748b",
  Lib: "#475569",
  Tables: "#7c3aed",
};

const EDGE_COLORS = {
  API: "#2563eb",
  Link: "#16a34a",
  Import: "#94a3b8",
  Table: "#7c3aed",
};

function routeOf(path) {
  if (path.startsWith("app/api/") && path.endsWith("/route.js")) {
    return "/" + path.slice(4, -"/route.js".length);
  }
  if (path === "app/page.js" || path === "app/page.jsx") return "/";
  if (path.startsWith("app/") && /\/page\.(js|jsx)$/.test(path)) {
    return "/" + path.slice(4).replace(/\/page\.(js|jsx)$/, "");
  }
  return null;
}

function groupOf(route, path) {
  if (route && route.startsWith("/api")) return "API";
  if (route && route.startsWith("/admin/express")) return "Express";
  if (route && route.startsWith("/admin")) return "Admin";
  if (route && route.startsWith("/driver")) return "Driver";
  if (route && route.startsWith("/store-owner")) return "Store Owner";
  if (route && route.startsWith("/trader")) return "Trader";
  if (route && route.includes("taxi")) return "Taxi";
  if (path.startsWith("components/")) return "Components";
  if (path.startsWith("lib/")) return "Lib";
  return "Customer";
}

function parseRepomix(text) {
  const parts = text.split(/<file path="([^"]+)">/);
  const files = {};

  for (let i = 1; i < parts.length - 1; i += 2) {
    files[parts[i]] = parts[i + 1].split("</file>")[0];
  }

  const nodes = {};
  const fileToNode = {};

  Object.keys(files).forEach((path) => {
    const route = routeOf(path);

    if (route) {
      nodes[route] = { id: route, label: route, group: groupOf(route, path), file: path };
      fileToNode[path] = route;
    } else if (
      (path.startsWith("components/") || path.startsWith("lib/")) &&
      /\.(js|jsx)$/.test(path)
    ) {
      const label = path.split("/").pop();
      nodes[path] = { id: path, label: label, group: groupOf(null, path), file: path };
      fileToNode[path] = path;
    }
  });

  const componentByName = {};
  Object.values(nodes).forEach((node) => {
    if (node.group === "Components" || node.group === "Lib") {
      componentByName[node.label.replace(/\.(js|jsx)$/, "")] = node.id;
    }
  });

  const edgeSet = new Set();
  const edges = [];

  function addEdge(source, target, type) {
    if (!source || !target || source === target) return;
    const key = source + "|" + target + "|" + type;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);
    edges.push({ source: source, target: target, type: type });
  }

  Object.keys(files).forEach((path) => {
    const source = fileToNode[path];
    if (!source) return;

    const code = files[path];
    let match;

    const apiRegex = /["'`](\/api\/[^"'`\s?${}]+)/g;
    while ((match = apiRegex.exec(code)) !== null) {
      const api = match[1].replace(/\/$/, "");
      if (nodes[api]) addEdge(source, api, "API");
    }

    const linkRegex = /(?:href=|router\.push\(|window\.location\.href\s*=)\s*["'`](\/[^"'`\s?${}]+)/g;
    while ((match = linkRegex.exec(code)) !== null) {
      const link = match[1].replace(/\/$/, "") || "/";
      if (nodes[link] && !link.startsWith("/api")) addEdge(source, link, "Link");
    }

    const importRegex = /from\s+['"]([^'"]+)['"]/g;
    while ((match = importRegex.exec(code)) !== null) {
      const base = match[1].split("/").pop();
      if (componentByName[base]) addEdge(source, componentByName[base], "Import");
    }

    const tableRegex = /\.from\(['"]([^'"]+)['"]\)/g;
    while ((match = tableRegex.exec(code)) !== null) {
      const tableId = "table:" + match[1];
      if (!nodes[tableId]) {
        nodes[tableId] = {
          id: tableId,
          label: match[1],
          group: "Tables",
          file: "Supabase table",
        };
      }
      addEdge(source, tableId, "Table");
    }
  });

  return { nodes: Object.values(nodes), edges: edges };
}

// ترتيب الصناديق بالعرض: كل مجموعة منطقة، و جواتها اعمدة قصيرة
function layout(nodes) {
  const nodeWidth = 220;
  const nodeHeight = 30;
  const gapX = 12;
  const gapY = 8;
  const groupGap = 28;
  const headerHeight = 42;

  const byGroup = {};
  GROUP_ORDER.forEach((group) => {
    byGroup[group] = nodes
      .filter((node) => node.group === group)
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  // صفوف المجموعات بالعرض
  const rows = [
    ["Customer", "Admin", "Express"],
    ["Driver", "Store Owner", "Trader", "Taxi", "Components", "Lib"],
    ["API"],
    ["Tables"],
  ];

  const positions = {};
  const groupBoxes = [];
  let y = 16;
  let maxWidth = 0;

  rows.forEach((row) => {
    let x = 16;
    let rowHeight = 0;

    row.forEach((group) => {
      const list = byGroup[group] || [];
      if (list.length === 0) return;

      let columns = 1;
      if (list.length > 60) columns = 6;
      else if (list.length > 30) columns = 4;
      else if (list.length > 14) columns = 3;
      else if (list.length > 6) columns = 2;

      const rowsInGroup = Math.ceil(list.length / columns);
      const width = columns * nodeWidth + (columns - 1) * gapX + 24;
      const height = headerHeight + rowsInGroup * (nodeHeight + gapY) + 16;

      groupBoxes.push({ group: group, x: x, y: y, width: width, height: height, count: list.length });

      list.forEach((node, index) => {
        const column = Math.floor(index / rowsInGroup);
        const rowIndex = index % rowsInGroup;
        positions[node.id] = {
          x: x + 12 + column * (nodeWidth + gapX),
          y: y + headerHeight + rowIndex * (nodeHeight + gapY),
          width: nodeWidth,
          height: nodeHeight,
        };
      });

      x += width + groupGap;
      if (height > rowHeight) rowHeight = height;
    });

    if (x > maxWidth) maxWidth = x;
    y += rowHeight + groupGap;
  });

  return { positions: positions, groupBoxes: groupBoxes, width: maxWidth + 16, height: y + 16 };
}

export default function ProjectMapPage() {
  const [data, setData] = useState(null);
  const [fileName, setFileName] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [showTableLines, setShowTableLines] = useState(false);
  const [zoom, setZoom] = useState(0.55);
  const fileInputRef = useRef(null);

  function handleFile(file) {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setData(parseRepomix(String(reader.result || "")));
      setSelected(null);
    };
    reader.readAsText(file);
  }

  const map = useMemo(() => {
    if (!data) return null;
    return layout(data.nodes);
  }, [data]);

  const connectedIds = useMemo(() => {
    if (!data || !selected) return null;
    const set = new Set([selected]);
    data.edges.forEach((edge) => {
      if (edge.source === selected) set.add(edge.target);
      if (edge.target === selected) set.add(edge.source);
    });
    return set;
  }, [data, selected]);

  const selectedNode = data && selected ? data.nodes.find((n) => n.id === selected) : null;
  const outgoing = data && selected ? data.edges.filter((e) => e.source === selected) : [];
  const incoming = data && selected ? data.edges.filter((e) => e.target === selected) : [];
  const tableCount = data ? data.nodes.filter((n) => n.group === "Tables").length : 0;

  return (
    <div dir="rtl" style={{ fontFamily: "system-ui, sans-serif", background: "#f8fafc", minHeight: "100vh" }}>
      <div style={{ background: "#0f172a", color: "#fff", padding: "16px 20px" }}>
        <div style={{ fontSize: 22, fontWeight: 800 }}>خريطة مشروع MD-Marketplace</div>
        {data && (
          <div style={{ marginTop: 6, fontSize: 14, opacity: 0.85 }}>
            {data.nodes.length} صندوق - {data.edges.length} وصلة - {tableCount} جدول
            {fileName ? " - الملف: " + fileName : ""}
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: 14 }}>
        <button
          onClick={() => fileInputRef.current && fileInputRef.current.click()}
          style={{ background: "#2563eb", color: "#fff", border: 0, borderRadius: 8, padding: "10px 16px", fontWeight: 700, cursor: "pointer" }}
        >
          حط ملف Repomix
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xml,.txt"
          style={{ display: "none" }}
          onChange={(event) => handleFile(event.target.files[0])}
        />

        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="فتش عن صفحة او جدول..."
          style={{ padding: "10px 12px", borderRadius: 8, border: "1px solid #cbd5e1", minWidth: 240 }}
        />

        <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 14 }}>
          <input
            type="checkbox"
            checked={showTableLines}
            onChange={(event) => setShowTableLines(event.target.checked)}
          />
          إظهار خطوط الجداول
        </label>

        <button onClick={() => setZoom(Math.min(1.4, zoom + 0.1))} style={{ padding: "8px 12px", borderRadius: 8, cursor: "pointer" }}>+</button>
        <button onClick={() => setZoom(Math.max(0.2, zoom - 0.1))} style={{ padding: "8px 12px", borderRadius: 8, cursor: "pointer" }}>-</button>

        <span style={{ fontSize: 13 }}>
          <span style={{ color: EDGE_COLORS.API, fontWeight: 800 }}>—</span> API{" "}
          <span style={{ color: EDGE_COLORS.Link, fontWeight: 800 }}>—</span> صفحة لصفحة{" "}
          <span style={{ color: EDGE_COLORS.Import, fontWeight: 800 }}>—</span> Component{" "}
          <span style={{ color: EDGE_COLORS.Table, fontWeight: 800 }}>—</span> جدول
        </span>
      </div>

      {!data && (
        <div
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            handleFile(event.dataTransfer.files[0]);
          }}
          style={{ margin: 20, border: "2px dashed #94a3b8", borderRadius: 16, padding: 60, textAlign: "center", background: "#fff" }}
        >
          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 10 }}>حط ملف Repomix هون</div>
          <div style={{ color: "#64748b" }}>اسحب الملف و افلتو هون، او كبوس زر حط ملف Repomix فوق</div>
          <div style={{ color: "#64748b", marginTop: 8 }}>الملف بينقرا بمتصفحك بس، ما بيروح على السيرفر</div>
        </div>
      )}

      {data && map && (
        <div style={{ display: "flex", alignItems: "flex-start" }}>
          <div style={{ overflow: "auto", flex: 1, maxHeight: "calc(100vh - 170px)", background: "#fff" }}>
            <div style={{ width: map.width * zoom, height: map.height * zoom, position: "relative" }}>
              <div
                style={{
                  width: map.width,
                  height: map.height,
                  position: "relative",
                  transform: "scale(" + zoom + ")",
                  transformOrigin: "top right",
                }}
                onClick={() => setSelected(null)}
              >
                {map.groupBoxes.map((box) => (
                  <div
                    key={box.group}
                    style={{
                      position: "absolute",
                      left: box.x,
                      top: box.y,
                      width: box.width,
                      height: box.height,
                      background: GROUP_COLORS[box.group] + "14",
                      border: "2px solid " + GROUP_COLORS[box.group],
                      borderRadius: 14,
                    }}
                  >
                    <div style={{ padding: "10px 12px", fontWeight: 800, color: GROUP_COLORS[box.group] }} dir="ltr">
                      {box.group} ({box.count})
                    </div>
                  </div>
                ))}

                <svg width={map.width} height={map.height} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
                  {data.edges.map((edge, index) => {
                    if (edge.type === "Table" && !showTableLines && edge.source !== selected && edge.target !== selected) {
                      return null;
                    }
                    const from = map.positions[edge.source];
                    const to = map.positions[edge.target];
                    if (!from || !to) return null;

                    const isActive = selected && (edge.source === selected || edge.target === selected);
                    const opacity = selected ? (isActive ? 0.95 : 0.04) : 0.28;

                    return (
                      <line
                        key={index}
                        x1={from.x + from.width / 2}
                        y1={from.y + from.height / 2}
                        x2={to.x + to.width / 2}
                        y2={to.y + to.height / 2}
                        stroke={EDGE_COLORS[edge.type]}
                        strokeWidth={isActive ? 2.4 : 1}
                        strokeDasharray={edge.type === "Import" ? "5 5" : ""}
                        opacity={opacity}
                      />
                    );
                  })}
                </svg>

                {data.nodes.map((node) => {
                  const pos = map.positions[node.id];
                  if (!pos) return null;

                  const matchesSearch =
                    !search || node.label.toLowerCase().includes(search.toLowerCase());
                  const dimmed =
                    (connectedIds && !connectedIds.has(node.id)) || !matchesSearch;

                  return (
                    <div
                      key={node.id}
                      dir="ltr"
                      title={node.file}
                      onClick={(event) => {
                        event.stopPropagation();
                        setSelected(node.id);
                      }}
                      style={{
                        position: "absolute",
                        left: pos.x,
                        top: pos.y,
                        width: pos.width,
                        height: pos.height,
                        background: selected === node.id ? "#fef08a" : "#fff",
                        border: "1px solid " + GROUP_COLORS[node.group],
                        borderRadius: 7,
                        fontSize: 11,
                        fontFamily: "monospace",
                        display: "flex",
                        alignItems: "center",
                        padding: "0 8px",
                        overflow: "hidden",
                        whiteSpace: "nowrap",
                        cursor: "pointer",
                        opacity: dimmed ? 0.18 : 1,
                        zIndex: selected === node.id ? 5 : 2,
                      }}
                    >
                      {node.label}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {selectedNode && (
            <div style={{ width: 320, background: "#fff", borderRight: "1px solid #e2e8f0", padding: 16, maxHeight: "calc(100vh - 170px)", overflow: "auto" }}>
              <div dir="ltr" style={{ fontFamily: "monospace", fontWeight: 800, wordBreak: "break-all" }}>
                {selectedNode.label}
              </div>
              <div style={{ marginTop: 8, fontSize: 13, color: "#475569" }}>
                المجموعة: {selectedNode.group}
              </div>
              <div dir="ltr" style={{ marginTop: 4, fontSize: 12, color: "#64748b", wordBreak: "break-all" }}>
                {selectedNode.file}
              </div>

              <div style={{ marginTop: 18, fontWeight: 800 }}>بيروح ل ({outgoing.length})</div>
              {outgoing.map((edge, index) => (
                <div key={index} dir="ltr" style={{ fontFamily: "monospace", fontSize: 12, padding: "5px 0", borderBottom: "1px solid #f1f5f9", cursor: "pointer" }} onClick={() => setSelected(edge.target)}>
                  <span style={{ color: EDGE_COLORS[edge.type], fontWeight: 800 }}>{edge.type}</span> {edge.target.replace("table:", "")}
                </div>
              ))}

              <div style={{ marginTop: 18, fontWeight: 800 }}>بيجي من ({incoming.length})</div>
              {incoming.map((edge, index) => (
                <div key={index} dir="ltr" style={{ fontFamily: "monospace", fontSize: 12, padding: "5px 0", borderBottom: "1px solid #f1f5f9", cursor: "pointer" }} onClick={() => setSelected(edge.source)}>
                  <span style={{ color: EDGE_COLORS[edge.type], fontWeight: 800 }}>{edge.type}</span> {edge.source.replace("table:", "")}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
