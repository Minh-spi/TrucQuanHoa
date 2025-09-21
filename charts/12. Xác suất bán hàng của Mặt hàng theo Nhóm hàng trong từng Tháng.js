// charts/12. Xác suất bán hàng của Mặt hàng theo Nhóm hàng trong từng Tháng.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước tổng thể của vùng biểu đồ
    const totalWidth = 1100;
    const totalHeight = 600;

    // Kích thước cho mỗi subplot (biểu đồ con)
    const subplotMargin = { top: 40, right: 30, bottom: 50, left: 50 }; // Điều chỉnh margins
    const subplotWidth = (totalWidth - subplotMargin.left - subplotMargin.right) / 2 - 50; // 2 cột
    const subplotHeight = (totalHeight - subplotMargin.top - subplotMargin.bottom) / 3 - 30; // 3 hàng

    // 1. Tạo SVG container
    d3.select(selector).selectAll("*").remove(); // Xóa mọi SVG cũ
    const container = d3.select(selector)
        .style("display", "grid") // Sử dụng CSS Grid để bố trí các subplot
        .style("grid-template-columns", "repeat(2, 1fr)") // 2 cột
        .style("grid-template-rows", "repeat(3, 1fr)") // 3 hàng
        .style("gap", "20px") // Khoảng cách giữa các subplot
        .style("padding", "20px")
        .style("overflow-y", "auto"); // Cho phép cuộn nếu có nhiều subplot

    // 2. Tải dữ liệu CSV
    const rawData = await d3.csv(dataPath);

    // 3. Xử lý dữ liệu: Tính xác suất bán hàng của Mặt hàng theo Nhóm hàng trong từng Tháng
    const orderedMonths = Array.from({ length: 12 }, (_, i) => i + 1); // [1, 2, ..., 12]
    const monthLabels = orderedMonths.map(m => `T${String(m).padStart(2, '0')}`); // T01, T02, ...

    let allChartData = []; // Chứa dữ liệu cho tất cả các subplot (theo nhóm hàng)

    // Bảng màu tùy chỉnh cho từng MẶT HÀNG (tương tự D1)
    const itemColorMap = {
        "BOT01": "#4C78A8",

        "SET04": "#54A24B",
        "SET03": "#F58518",
        "SET05": "#90CC75",
        "SET02": "#F7C89E",
        "SET01": "#8AD2E9",
        "SET06": "#ECCB4E",
        "SET07": "#FFE0B3",

        "THO03": "#E45756",
        "THO01": "#72B7B2",
        "THO02": "#A2DEE1",
        "THO04": "#CF4E56",
        "THO05": "#F2A7A8",

        "TMX01": "#D988B3",
        "TMX03": "#A878B3",
        "TMX02": "#E6B8D0",

        "TTC01": "#A878B3", // Tableau có thể dùng lại màu này cho TTC01
        "TTC02": "#8B4513",
    };

    // Bảng màu cho Nhóm hàng (dùng làm fallback)
    const groupColorScheme = {
        "BOT": "#4C78A8",
        "SET": "#F58518",
        "THO": "#E45756",
        "TMX": "#72B7B2",
        "TTC": "#54A24B",
    };

    // Group raw data by product group first
    const rawDataByGroup = d3.group(rawData, d => d['Mã nhóm hàng']);

    rawDataByGroup.forEach((groupTransactions, groupCode) => {
        const groupName = groupTransactions[0]['Tên nhóm hàng'];
        let subplotData = []; // Dữ liệu cho subplot của nhóm này

        orderedMonths.forEach(month => {
            // Lọc giao dịch của nhóm này trong tháng hiện tại
            const transactionsInMonthForGroup = groupTransactions.filter(d => new Date(d['Thời gian tạo đơn']).getMonth() + 1 === month);

            // Tổng số đơn hàng duy nhất của nhóm này trong tháng hiện tại (mẫu số)
            const uniqueOrdersInGroupAndMonth = new Set(transactionsInMonthForGroup.map(d => d['Mã đơn hàng']));
            const totalOrdersInGroupAndMonth = uniqueOrdersInGroupAndMonth.size;

            if (totalOrdersInGroupAndMonth === 0) {
                // Nếu tháng này không có đơn hàng nào cho nhóm, chúng ta vẫn muốn giữ tháng
                // nhưng với xác suất 0% hoặc không có điểm dữ liệu cho tháng đó
                // Theo ảnh Tableau, các đường vẫn tiếp nối. Cần cẩn thận.
                // Để đơn giản, nếu không có giao dịch trong tháng đó cho nhóm,
                // chúng ta sẽ bỏ qua việc tính xác suất cho các mặt hàng trong tháng đó
                // hoặc thêm với xác suất 0. Nếu bỏ qua, d3.line sẽ không vẽ đoạn đó.
                // Để khớp ảnh, ta cần đảm bảo mọi tháng có đủ 12 điểm, ngay cả khi 0.
                // Tuy nhiên, việc tính toán từng mặt hàng sẽ phức tạp hơn nếu phải tạo giả
                // các điểm 0 cho từng mặt hàng.
                // Chúng ta sẽ bỏ qua tháng/mặt hàng nếu không có dữ liệu thực.
                // d3.line sẽ tự xử lý các khoảng trống nếu dữ liệu bị thiếu.
                 return; 
            }

            // Group transactions by item within this group and month
            const itemsInGroupAndMonth = d3.rollup(transactionsInMonthForGroup,
                v => ({
                    ordersWithItem: new Set(v.map(d => d['Mã đơn hàng'])).size,
                    totalQuantity: d3.sum(v, d => +d['SL']),
                    itemCode: v[0]['Mã mặt hàng']
                }),
                d => d['Tên mặt hàng']
            );
            
            itemsInGroupAndMonth.forEach((itemData, itemName) => {
                const probability = (itemData.ordersWithItem / totalOrdersInGroupAndMonth) * 100;
                subplotData.push({
                    month: month,
                    item: itemName,
                    itemCode: itemData.itemCode,
                    ordersWithItem: itemData.ordersWithItem,
                    totalQuantity: itemData.totalQuantity,
                    probability: probability,
                    groupCode: groupCode,
                    groupName: groupName
                });
            });
        });
        // Sắp xếp dữ liệu trong subplot theo item và sau đó theo tháng
        subplotData.sort((a, b) => a.item.localeCompare(b.item) || a.month - b.month);
        allChartData.push({ groupCode, groupName, data: subplotData });
    });

    // Sắp xếp các nhóm hàng để thứ tự hiển thị giống Tableau
    const orderedGroupCodes = ["BOT", "SET", "THO", "TMX", "TTC"];
    allChartData.sort((a, b) => orderedGroupCodes.indexOf(a.groupCode) - orderedGroupCodes.indexOf(b.groupCode));

    // 4. Định nghĩa hàm render cho từng subplot
    allChartData.forEach(groupChart => {
        const { groupCode, groupName, data: subplotRawData } = groupChart;

        // Group subplotRawData by item to draw multiple lines
        const nestedSubplotData = d3.group(subplotRawData, d => d.item);

        // Tạo một div riêng cho mỗi subplot
        const subplotDiv = container.append("div")
            .attr("class", "subplot-container")
            .style("border", "1px solid #ddd")
            .style("padding", "10px")
            .style("background-color", "#fff")
            .style("border-radius", "5px")
            .style("box-shadow", "0 1px 3px rgba(0,0,0,0.1)");
        
        subplotDiv.append("h4")
            .attr("class", "subplot-title")
            .style("text-align", "center")
            .style("margin", "0 0 10px 0")
            .style("font-size", "16px")
            .style("color", "#333")
            .text(`[${groupCode}] ${groupName}`);

        const subplotSvg = subplotDiv.append("svg")
            .attr("width", subplotWidth + subplotMargin.left + subplotMargin.right)
            .attr("height", subplotHeight + subplotMargin.top + subplotMargin.bottom)
            .append("g")
            .attr("transform", `translate(${subplotMargin.left},${subplotMargin.top})`);

        // Scales cho subplot
        // Tùy chỉnh domain Y cho từng subplot để khớp với ảnh Tableau (BOT từ 90%, SET từ 0%, THO từ 15%...)
        let yDomainMin = 0;
        let yDomainMax = 100; // Mặc định
        if (groupCode === "BOT") { yDomainMin = 90; yDomainMax = 110; }
        else if (groupCode === "SET") { yDomainMin = 5; yDomainMax = 25; }
        else if (groupCode === "THO") { yDomainMin = 15; yDomainMax = 35; }
        else if (groupCode === "TMX") { yDomainMin = 30; yDomainMax = 50; }
        else if (groupCode === "TTC") { yDomainMin = 30; yDomainMax = 75; }

        const xSubplot = d3.scalePoint()
            .domain(monthLabels)
            .range([0, subplotWidth]);

        const ySubplot = d3.scaleLinear()
            .domain([yDomainMin, yDomainMax])
            .range([subplotHeight, 0]);

        // 5. Tạo Tooltip
        const tooltip = d3.select("body").select(".d3-tooltip");

        // Vẽ trục X cho subplot
        subplotSvg.append("g")
            .attr("class", "x-axis axis")
            .attr("transform", `translate(0,${subplotHeight})`)
            .call(d3.axisBottom(xSubplot).tickSizeOuter(0));
        
        // Vẽ trục Y cho subplot
        subplotSvg.append("g")
            .attr("class", "y-axis axis")
            .call(d3.axisLeft(ySubplot)
                  .tickSizeOuter(0)
                  .tickSizeInner(-subplotWidth) // Grid lines
                  .tickFormat(d => d + "%")
            );

        // 6. Tạo Line Generator
        const line = d3.line()
            .defined(d => d.probability !== undefined) // Chỉ vẽ nếu có dữ liệu
            .x(d => xSubplot(`T${String(d.month).padStart(2, '0')}`))
            .y(d => ySubplot(d.probability));

        // 7. Vẽ các đường
        subplotSvg.selectAll(".line")
            .data(nestedSubplotData)
            .enter()
            .append("path")
            .attr("class", "line")
            .attr("fill", "none")
            .attr("stroke", ([itemName, values]) => itemColorMap[values[0].itemCode] || groupColorScheme[values[0].groupCode] || "#999999")
            .attr("stroke-width", 2)
            .attr("d", ([itemName, values]) => line(values));

        // 8. Vẽ các điểm dữ liệu và xử lý hover
        const points = subplotSvg.selectAll(".point-group")
            .data(nestedSubplotData)
            .enter()
            .append("g")
            .attr("class", "point-group")
            .attr("fill", ([itemName, values]) => itemColorMap[values[0].itemCode] || groupColorScheme[values[0].groupCode] || "#999999");

        points.selectAll(".point")
            .data(([itemName, values]) => values)
            .enter()
            .append("circle")
            .attr("class", "point")
            .attr("cx", d => xSubplot(`T${String(d.month).padStart(2, '0')}`))
            .attr("cy", d => ySubplot(d.probability))
            .attr("r", 3) // Kích thước điểm nhỏ hơn
            .attr("stroke", "white")
            .attr("stroke-width", 0.5) // Viền mỏng hơn
            .on("mouseover", function(event, d) {
                d3.select(this).attr("r", 5).style("fill", "darkgray");
                tooltip.transition().duration(200).style("opacity", .9);
                tooltip.html(`
                    <b>Tháng ${String(d.month).padStart(2, '0')} | Mặt hàng:</b> [${d.itemCode}] ${d.item}<br>
                    <b>Nhóm hàng:</b> [${d.groupCode}] ${d.groupName}<br>
                    <b>SL Đơn Bán:</b> ${d3.format(",.0f")(d.ordersWithItem)}<br>
                    <b>Xác suất Bán / Nhóm hàng:</b> ${d3.format(".1f")(d.probability)}%
                `)
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function(event, d) {
                d3.select(this).attr("r", 3).style("fill", d3.select(this.parentNode).attr("fill"));
                tooltip.transition().duration(500).style("opacity", 0);
            });
    });
}