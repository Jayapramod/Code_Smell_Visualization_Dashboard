import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Label,
} from "recharts";

import "./SmellChart.css";

const SMELL_TYPES = [
  "Long Function",
  "Long File",
  "Too Many Parameters",
  "High Complexity",
  "Deep Nesting",
  "TODO/FIXME",
];

const COLORS = [
  "#6366f1",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#10b981",
];

function SmellChart({ smells = [] }) {
  // Count each smell by its type field
  const chartData = SMELL_TYPES.map((type) => ({
    type,
    count: smells.filter(
      (smell) =>
        smell.type?.toLowerCase() === type.toLowerCase()
    ).length,
  }));

  const totalSmells = chartData.reduce(
    (total, item) => total + item.count,
    0
  );

  // Remove zero-count slices from the actual chart
  const visibleData = chartData.filter(
    (item) => item.count > 0
  );

  return (
    <section className="charts-section">
      <div className="charts-heading">
        <div>
          <h2>Charts</h2>
          <p>Distribution of code smells across your repository.</p>
        </div>
      </div>

      <div className="smell-chart-card">

        <div className="chart-title">
          <h3>Code Smell Distribution</h3>
          <span>By type</span>
        </div>

        <div className="chart-content">

          <div className="donut-chart">
            {totalSmells > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={visibleData}
                    dataKey="count"
                    nameKey="type"
                    innerRadius="65%"
                    outerRadius="90%"
                    paddingAngle={3}
                    stroke="none"
                  >
                    {visibleData.map((entry) => (
                      <Cell
                        key={entry.type}
                        fill={
                          COLORS[
                            SMELL_TYPES.indexOf(entry.type)
                          ]
                        }
                      />
                    ))}

                    <Label
                      position="center"
                      content={({ viewBox }) => {
                        const { cx, cy } = viewBox;

                        return (
                          <g>
                            <text
                              x={cx}
                              y={cy - 8}
                              textAnchor="middle"
                              className="chart-center-total"
                            >
                              {totalSmells}
                            </text>

                            <text
                              x={cx}
                              y={cy + 17}
                              textAnchor="middle"
                              className="chart-center-label"
                            >
                              Total Smells
                            </text>
                          </g>
                        );
                      }}
                    />
                  </Pie>

                  <Tooltip
                    formatter={(value, name) => [
                      value,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-chart">
                <h3>0</h3>
                <p>No code smells detected</p>
              </div>
            )}
          </div>

          <div className="chart-legend">
            {chartData.map((item, index) => (
              <div
                className="legend-item"
                key={item.type}
              >
                <div className="legend-label">
                  <span
                    className="legend-color"
                    style={{ backgroundColor: COLORS[index] }}
                  />

                  <span>{item.type}</span>
                </div>

                <strong>{item.count}</strong>
              </div>
            ))}
          </div>

        </div>
      </div>
    </section>
  );
}

export default SmellChart;