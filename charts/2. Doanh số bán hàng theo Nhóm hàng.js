// charts/2. Doanh số bán hàng theo Nhóm hàng.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 100, bottom: 80, left: 150 }; // Điều chỉnh margins
    const width = 1000 - margin.left - margin.right; // Tùy chỉnh tổng chiều rộng
    const height = 400 - margin.top - margin.bottom; // Tùy chỉnh tổng chiều cao (ít nhóm hơn Q1)

    // 1. Tạo SVG container
    const svg = d3.select(selector)
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // 2. Tải dữ liệu CSV
    const rawData = await d3.csv(dataPath);

    // 3. Xử lý dữ liệu: Tính tổng doanh số và số lượng theo Nhóm hàng
    const salesByItemGroup = d3.rollup(rawData,
        v => ({
            totalSales: d3.sum(v, d => +d['Thành tiền']),
            totalQuantity: d3.sum(v, d => +d['SL']),
            itemGroup: v[0]['Tên nhóm hàng'] // Lấy tên nhóm hàng
        }),
        d => d['Mã nhóm hàng'] // Nhóm theo 'Mã nhóm hàng'
    );

    let chartData = Array.from(salesByItemGroup, ([itemGroupCode, data]) => ({
        itemGroupCode: itemGroupCode,
        itemGroup: data.itemGroup,
        sales: data.totalSales,
        quantity: data.totalQuantity
    }));

    // Sắp xếp dữ liệu giảm dần theo doanh số
    chartData.sort((a, b) => b.sales - a.sales);

    // Định dạng tên nhóm hàng để hiển thị trên trục Y giống Tableau: [Mã nhóm hàng] Tên nhóm hàng
    const formattedItemGroupNames = chartData.map(d => `[${d.itemGroupCode}] ${d.itemGroup}`);

    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (doanh số)
    const x = d3.scaleLinear()
        .domain([0, d3.max(chartData, d => d.sales) * 1.05]) // Thêm 5% cho khoảng trống
        .range([0, width]);

    // Scale cho trục Y (nhóm hàng)
    const y = d3.scaleBand()
        .domain(formattedItemGroupNames)
        .range([0, height])
        .paddingInner(0.1); // Khoảng cách giữa các cột

    // Scale màu cho Nhóm hàng (sử dụng cùng dải màu như Q1 để có sự nhất quán)
    const itemGroupCodes = chartData.map(d => d.itemGroupCode); // Các mã nhóm hàng hiện có
    const color = d3.scaleOrdinal()
        .domain(itemGroupCodes)
        .range(d3.schemeCategory10); // Sử dụng một scheme màu có sẵn của D3

    // 5. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x)
              .ticks(5)
              .tickFormat(d => {
                  if (d === 0) return "0M";
                  let formatted = d3.format(".0s")(d);
                  if (formatted.endsWith("G")) return formatted.replace("G", "B"); // Thay G bằng B cho tỷ
                  return formatted;
              }));
    
    // Thêm nhãn cho trục X
    svg.append("text")
        .attr("class", "x-axis-label")
        .attr("x", width / 2)
        .attr("y", height + margin.bottom / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Tổng Doanh số (VND)");

    // 6. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis axis")
        .call(d3.axisLeft(y));

    // Thêm nhãn cho trục Y
    svg.append("text")
        .attr("class", "y-axis-label")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 15) // Điều chỉnh vị trí
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Nhóm hàng");

    // Helper function để định dạng doanh số cho label và tooltip
    function formatSales(value) {
        if (value >= 1_000_000_000) return d3.format(",.1f")(value / 1_000_000_000) + " Tỷ VND";
        if (value >= 1_000_000) return d3.format(",.0f")(value / 1_000_000) + " triệu VND";
        return d3.format(",.0f")(value) + " VND";
    }

    // 7. Tạo Tooltip
    // Sử dụng lại tooltip đã định nghĩa trong index.html/style.css
    const tooltip = d3.select("body").select(".d3-tooltip"); // Chọn tooltip đã có

    // 8. Vẽ các cột biểu đồ
    svg.selectAll(".bar")
        .data(chartData)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", 0)
        .attr("y", d => y(`[${d.itemGroupCode}] ${d.itemGroup}`))
        .attr("width", d => x(d.sales))
        .attr("height", y.bandwidth())
        .attr("fill", d => color(d.itemGroupCode)) // Tô màu theo mã nhóm hàng
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7); // Làm mờ cột khi hover
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Nhóm hàng:</b> [${d.itemGroupCode}] ${d.itemGroup}<br>
                <b>Doanh số bán:</b> ${formatSales(d.sales)}<br>
                <b>Số lượng bán:</b> ${d3.format(",.0f")(d.quantity)} SKUs
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function(event, d) {
            d3.select(this).attr("opacity", 1); // Trở lại bình thường
            tooltip.transition().duration(500).style("opacity", 0);
        });

    // 9. Thêm giá trị lên các cột
    svg.selectAll(".bar-label")
        .data(chartData)
        .enter()
        .append("text")
        .attr("class", "bar-label")
        .attr("x", d => x(d.sales) + 5) // Đặt sau cột một chút
        .attr("y", d => y(`[${d.itemGroupCode}] ${d.itemGroup}`) + y.bandwidth() / 2 + 3) // Căn giữa theo chiều dọc
        .text(d => formatSales(d.sales))
        .attr("font-size", "11px")
        .attr("fill", "#333");
}