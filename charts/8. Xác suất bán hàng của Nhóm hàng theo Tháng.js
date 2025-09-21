// charts/8. Xác suất bán hàng của Nhóm hàng theo Tháng.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 50, bottom: 80, left: 80 }; // Tăng right margin cho legend
    const width = 1100 - margin.left - margin.right;
    const height = 600 - margin.top - margin.bottom;

    // 1. Tạo SVG container
    d3.select(selector).selectAll("*").remove(); // Xóa mọi SVG cũ
    const svg = d3.select(selector)
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // 2. Tải dữ liệu CSV
    const rawData = await d3.csv(dataPath);

    // 3. Xử lý dữ liệu: Tính xác suất bán hàng của Nhóm hàng theo Tháng
    // Bước 1: Group data by Month
    const dataByMonth = d3.group(rawData, d => new Date(d['Thời gian tạo đơn']).getMonth() + 1);

    let chartData = [];
    const orderedMonths = Array.from({ length: 12 }, (_, i) => i + 1); // [1, 2, ..., 12]

    orderedMonths.forEach(month => {
        const transactionsInMonth = dataByMonth.get(month) || []; // Lấy giao dịch của tháng
        if (transactionsInMonth.length === 0) return; // Bỏ qua tháng không có dữ liệu

        const uniqueOrderIdsInMonth = new Set(transactionsInMonth.map(d => d['Mã đơn hàng']));
        const totalOrdersInMonth = uniqueOrderIdsInMonth.size;

        if (totalOrdersInMonth === 0) return; // Tránh chia cho 0

        // Group transactions in this month by product group
        const ordersByProductGroupInMonth = d3.rollup(transactionsInMonth,
            v => new Set(v.map(d => d['Mã đơn hàng'])), // Unique order IDs for this group in this month
            d => d['Mã nhóm hàng'],
            d => d['Tên nhóm hàng']
        );

        ordersByProductGroupInMonth.forEach((nameMap, groupCode) => {
            nameMap.forEach((orderSet, groupName) => {
                const ordersWithGroup = orderSet.size;
                const probability = (ordersWithGroup / totalOrdersInMonth) * 100;

                chartData.push({
                    month: month,
                    groupCode: groupCode,
                    groupName: groupName,
                    ordersWithGroup: ordersWithGroup,
                    probability: probability
                });
            });
        });
    });

    // Sắp xếp dữ liệu theo tháng và sau đó theo tên nhóm hàng (để đảm bảo thứ tự đường kẻ)
    chartData.sort((a, b) => a.month - b.month || a.groupName.localeCompare(b.groupName));

    // Nest data by product group for drawing multiple lines
    const nestedData = d3.group(chartData, d => d.groupName);

    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (tháng)
    const x = d3.scalePoint() // scalePoint tốt cho dữ liệu danh mục được sắp xếp
        .domain(orderedMonths.map(m => `Tháng ${String(m).padStart(2, '0')}`))
        .range([0, width])
        .padding(0.5); // Điều chỉnh padding

    // Scale cho trục Y (xác suất)
    const y = d3.scaleLinear()
        .domain([0, 75]) // Từ 0% đến 75% theo ảnh Tableau
        .range([height, 0]);

    // Scale màu cho Nhóm hàng (sử dụng cùng dải màu như các biểu đồ trước)
    const colorScheme = {
        "Bột": "#4C78A8",
        "Set trà": "#F58518",
        "Trà hoa": "#E45756",
        "Trà mix": "#72B7B2",
        "Trà củ, quả sấy": "#54A24B",
    };
    const color = d3.scaleOrdinal()
        .domain(Array.from(nestedData.keys()).sort()) // Sắp xếp domain để màu nhất quán
        .range(Array.from(nestedData.keys()).sort().map(group => colorScheme[group] || "#999999"));

    // 5. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x));
    
    // Thêm nhãn cho trục X
    svg.append("text")
        .attr("class", "x-axis-label")
        .attr("x", width / 2)
        .attr("y", height + margin.bottom / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Tháng");

    // 6. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis axis")
        .call(d3.axisLeft(y)
              .tickSizeOuter(0)
              .tickSizeInner(-width) // Thêm grid lines ngang
              .tickFormat(d => d + "%")); // Định dạng thành phần trăm

    // Thêm nhãn cho trục Y
    svg.append("text")
        .attr("class", "y-axis-label")
        .attr("transform", "rotate(-90)")
        .attr("y", -margin.left + 15)
        .attr("x", -height / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Xác suất bán hàng (%)");

    // 7. Tạo Line Generator
    const line = d3.line()
        .x(d => x(`Tháng ${String(d.month).padStart(2, '0')}`))
        .y(d => y(d.probability));

    // 8. Tạo Tooltip
    const tooltip = d3.select("body").select(".d3-tooltip");

    // 9. Vẽ các đường
    svg.selectAll(".line")
        .data(nestedData)
        .enter()
        .append("path")
        .attr("class", "line")
        .attr("fill", "none")
        .attr("stroke", ([groupName, values]) => color(groupName))
        .attr("stroke-width", 2)
        .attr("d", ([groupName, values]) => line(values));

    // 10. Vẽ các điểm dữ liệu và xử lý hover
    const points = svg.selectAll(".point-group")
        .data(nestedData)
        .enter()
        .append("g")
        .attr("class", "point-group")
        .attr("fill", ([groupName, values]) => color(groupName));

    points.selectAll(".point")
        .data(([groupName, values]) => values)
        .enter()
        .append("circle")
        .attr("class", "point")
        .attr("cx", d => x(`Tháng ${String(d.month).padStart(2, '0')}`))
        .attr("cy", d => y(d.probability))
        .attr("r", 4) // Kích thước điểm
        .attr("stroke", "white") // Viền trắng
        .attr("stroke-width", 1)
        .on("mouseover", function(event, d) {
            d3.select(this).attr("r", 6).style("fill", "darkgray"); // Tăng kích thước và đổi màu khi hover
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Tháng ${String(d.month).padStart(2, '0')} | Nhóm hàng:</b> [${d.groupCode}] ${d.groupName}<br>
                <b>SL Đơn Bán:</b> ${d3.format(",.0f")(d.ordersWithGroup)}<br>
                <b>Xác suất Bán:</b> ${d3.format(".1f")(d.probability)}%
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function(event, d) {
            d3.select(this).attr("r", 4).style("fill", d3.select(this.parentNode).attr("fill")); // Trở về kích thước và màu gốc
            tooltip.transition().duration(500).style("opacity", 0);
        });
    
      // 11. Cập nhật chú thích (legend)
    const legendContainer = d3.select(legendSelector);
    legendContainer.html("<h3>Nhóm hàng</h3>"); // Xóa chú thích cũ và thêm tiêu đề
    const uniqueItemGroups = Array.from(
    d3.group(chartData, d => d.groupCode),
    ([code, values]) => ({
        code: code,
        name: values[0].groupName
    })).sort((a,b) => a.code.localeCompare(b.code));

    const legendItems = legendContainer.selectAll(".legend-item")
        .data(uniqueItemGroups)
        .enter()
        .append("div")
        .attr("class", "legend-item")
        .style("display", "flex")
        .style("align-items", "center")
        .style("margin-bottom", "5px");

    legendItems.append("span")
        .style("width", "20px")
        .style("height", "12px")
        .style("background-color", d => color(d.name))
        .style("margin-right", "8px");

    legendItems.append("span")
        .text(d => `[${d.code}] ${d.name}`)
        .style("font-size", "12px");
}