interface StatusBadgeProps {
  type: "interview" | "company";
  value: string;
}

const interviewStyles: Record<string, { bg: string; text: string }> = {
  pending: { bg: "rgba(90,92,99,0.2)", text: "#5A5C63" },
  in_progress: { bg: "rgba(200,168,98,0.2)", text: "#B8860B" },
  completed: { bg: "rgba(93,170,109,0.2)", text: "#2E7D32" },
  needs_followup: { bg: "rgba(200,100,80,0.2)", text: "#C85A50" },
};

const companyStyles: Record<string, { bg: string; text: string }> = {
  family_office: { bg: "rgba(100,149,237,0.2)", text: "#6495ED" },
  institutional: { bg: "rgba(93,170,109,0.2)", text: "#5DAA6D" },
  syndicator: { bg: "rgba(200,168,98,0.2)", text: "#C8A862" },
  fund: { bg: "rgba(150,100,200,0.2)", text: "#9664C8" },
  other: { bg: "rgba(90,92,99,0.2)", text: "#5A5C63" },
};

const labels: Record<string, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  needs_followup: "Needs Follow-up",
  family_office: "Family Office",
  institutional: "Institutional",
  syndicator: "Syndicator",
  fund: "Fund",
  other: "Other",
};

export function StatusBadge({ type, value }: StatusBadgeProps) {
  const styles = type === "interview" ? interviewStyles : companyStyles;
  const style = styles[value] ?? { bg: "rgba(90,92,99,0.2)", text: "#5A5C63" };
  const label = labels[value] ?? value;

  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {label}
    </span>
  );
}
