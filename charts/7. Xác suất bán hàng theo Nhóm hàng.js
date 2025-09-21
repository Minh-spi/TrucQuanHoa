// charts/7. Xác suất bán hàng theo Nhóm hàng.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước và margins cho biểu đồ
    const margin = { top: 30, right: 100, bottom: 80, left: 150 }; // Điều chỉnh margins
    const width = 1000 - margin.left - margin.right;
    const height = 400 - margin.top - margin.bottom; // Ít nhóm hàng hơn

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

    // 3. Xử lý dữ liệu: Tính xác suất bán hàng theo Nhóm hàng
    // Lấy tất cả Mã đơn hàng duy nhất
    const allUniqueOrderIds = new Set(rawData.map(d => d['Mã đơn hàng']));
    const totalOrders = allUniqueOrderIds.size;

    // Grouping transactions by product group code and order ID
    // Để tìm số lượng đơn hàng duy nhất mà một nhóm hàng xuất hiện
    const ordersByProductGroup = d3.rollup(rawData,
        v => new Set(v.map(d => d['Mã đơn hàng'])), // Lấy các mã đơn hàng duy nhất cho nhóm này
        d => d['Mã nhóm hàng'],
        d => d['Tên nhóm hàng']
    );

    let chartData = [];
    ordersByProductGroup.forEach((nameMap, groupCode) => {
        nameMap.forEach((orderSet, groupName) => {
            const ordersWithGroup = orderSet.size;
            const probability = (ordersWithGroup / totalOrders) * 100; // Tính xác suất theo %
            chartData.push({
                groupCode: groupCode,
                groupName: groupName,
                ordersWithGroup: ordersWithGroup,
                probability: probability
            });
        });
    });

    // Sắp xếp dữ liệu giảm dần theo xác suất bán hàng
    chartData.sort((a, b) => b.probability - a.probability);

    // Tạo nhãn cho trục Y: [Mã nhóm hàng] Tên nhóm hàng
    const yLabels = chartData.map(d => `[${d.groupCode}] ${d.groupName}`);

    // 4. Định nghĩa Scales (tỷ lệ)
    // Scale cho trục X (xác suất)
    const x = d3.scaleLinear()
        .domain([0, d3.max(chartData, d => d.probability) * 1.1]) // Thêm khoảng trống
        .range([0, width]);

    // Scale cho trục Y (nhóm hàng)
    const y = d3.scaleBand()
        .domain(yLabels)
        .range([0, height])
        .paddingInner(0.1);

    // Scale màu cho Nhóm hàng (sử dụng cùng dải màu như Q1, Q2 để có sự nhất quán)
    const colorScheme = {
        "Bột": "#4C78A8",
        "Set trà": "#F58518",
        "Trà hoa": "#E45756",
        "Trà mix": "#72B7B2",
        "Trà củ, quả sấy": "#54A24B",
    };
    const color = d3.scaleOrdinal()
        .domain(chartData.map(d => d.groupName))
        .range(chartData.map(d => colorScheme[d.groupName] || "#999999"));

    // 5. Vẽ trục X
    svg.append("g")
        .attr("class", "x-axis axis")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x)
              .tickSizeOuter(0)
              .tickSizeInner(-height) // Thêm grid lines dọc
              .tickFormat(d => d + "%")); // Định dạng thành phần trăm
    
    // Thêm nhãn cho trục X
    svg.append("text")
        .attr("class", "x-axis-label")
        .attr("x", width / 2)
        .attr("y", height + margin.bottom / 2)
        .attr("text-anchor", "middle")
        .attr("fill", "black")
        .text("Xác suất bán hàng");

    // 6. Vẽ trục Y
    svg.append("g")
        .attr("class", "y-axis axis")
        .call(d3.axisLeft(y));

    // Thêm nhãn cho trục Y (nếu muốn, ảnh Tableau không có)
    // svg.append("text")
    //     .attr("class", "y-axis-label")
    //     .attr("transform", "rotate(-90)")
    //     .attr("y", -margin.left + 15)
    //     .attr("x", -height / 2)
    //     .attr("text-anchor", "middle")
    //     .attr("fill", "black")
    //     .text("Nhóm hàng");

    // 7. Tạo Tooltip
    const tooltip = d3.select("body").select(".d3-tooltip");

    // 8. Vẽ các cột biểu đồ
    svg.selectAll(".bar")
        .data(chartData)
        .enter()
        .append("rect")
        .attr("class", "bar")
        .attr("x", 0)
        .attr("y", d => y(`[${d.groupCode}] ${d.groupName}`))
        .attr("width", d => x(d.probability))
        .attr("height", y.bandwidth())
        .attr("fill", d => color(d.groupName))
        .on("mouseover", function(event, d) {
            d3.select(this).attr("opacity", 0.7);
            tooltip.transition().duration(200).style("opacity", .9);
            tooltip.html(`
                <b>Nhóm hàng:</b> [${d.groupCode}] ${d.groupName}<br>
                <b>SL Đơn Bán:</b> ${d3.format(",.0f")(d.ordersWithGroup)}<br>
                <b>Xác suất Bán:</b> ${d3.format(".1f")(d.probability)}%
            `)
            .style("left", (event.pageX + 10) + "px")
            .style("top", (event.pageY - 28) + "px");
        })
        .on("mouseout", function(event, d) {
            d3.select(this).attr("opacity", 1);
            tooltip.transition().duration(500).style("opacity", 0);
        });

    // 9. Thêm giá trị lên các cột
    svg.selectAll(".bar-label")
        .data(chartData)
        .enter()
        .append("text")
        .attr("class", "bar-label")
        .attr("x", d => x(d.probability) + 5) // Đặt sau cột một chút
        .attr("y", d => y(`[${d.groupCode}] ${d.groupName}`) + y.bandwidth() / 2 + 3)
        .text(d => d3.format(".1f")(d.probability) + "%") // Định dạng số thập phân 1 chữ số và %
        .attr("font-size", "11px")
        .attr("fill", "#333");
}