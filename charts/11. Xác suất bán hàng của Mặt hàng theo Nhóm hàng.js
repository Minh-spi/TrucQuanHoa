// charts/11. Xác suất bán hàng của Mặt hàng theo Nhóm hàng.js

export default async function render(selector, dataPath, legendSelector) {
    // Kích thước tổng thể của vùng biểu đồ
    const totalWidth = 1300;
    const totalHeight = 600;

    // Kích thước cho mỗi subplot (biểu đồ con)
    const subplotMargin = { top: 40, right: 30, bottom: 50, left: 210 }; // Điều chỉnh margins cho subplot
    const subplotWidth = (totalWidth - subplotMargin.left - subplotMargin.right) / 2 - 50; // Chia đôi, trừ thêm khoảng cách
    const subplotHeight = (totalHeight - subplotMargin.top - subplotMargin.bottom) / 3 - 30; // Chia ba, trừ thêm khoảng cách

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

    // 3. Xử lý dữ liệu: Tính xác suất bán hàng của Mặt hàng theo Nhóm hàng
    // Bước 1: Tổng hợp tất cả các đơn hàng duy nhất
    // const allUniqueOrderIds = new Set(rawData.map(d => d['Mã đơn hàng']));
    // const totalOrdersInAllData = allUniqueOrderIds.size; // Tổng số đơn hàng toàn bộ dữ liệu, không dùng ở đây

    // Bước 2: Group dữ liệu theo Mã nhóm hàng để tìm totalOrdersInGroup
    const dataByProductGroup = d3.group(rawData, d => d['Mã nhóm hàng']);

    let allChartData = []; // Chứa dữ liệu cho tất cả các subplot

    // === Bảng màu tùy chỉnh cho từng MẶT HÀNG dựa trên ảnh Tableau ===
    // Màu của mặt hàng sẽ ưu tiên ở đây. Nếu không tìm thấy, sẽ dùng màu của nhóm hàng.
    const itemColorMap = {
        "BOT01": "#4C78A8", // Blue (consistent with BOT group)

        "SET04": "#54A24B", // Green
        "SET03": "#F58518", // Orange
        "SET05": "#90CC75", // Light green
        "SET02": "#F7C89E", // Light orange
        "SET01": "#8AD2E9", // Light blue
        "SET06": "#ECCB4E", // Golden yellow
        "SET07": "#FFE0B3", // Very light yellow/beige

        "THO03": "#E45756", // Red
        "THO01": "#72B7B2", // Teal/light blue
        "THO02": "#A2DEE1", // Lighter teal/greenish
        "THO04": "#CF4E56", // Darker red (similar to THO03)
        "THO05": "#F2A7A8", // Light pink/red

        "TMX01": "#D988B3", // Pink
        "TMX03": "#A878B3", // Purple (seems to be reused with TTC01)
        "TMX02": "#E6B8D0", // Lighter pink

        "TTC01": "#A878B3", // Purple (same as TMX03)
        "TTC02": "#8B4513", // Brown
    };

    // Bảng màu cho Nhóm hàng (dùng làm fallback nếu item không có màu riêng)
    const groupColorScheme = {
        "BOT": "#4C78A8",          // Blue
        "SET": "#F58518",      // Orange
        "THO": "#E45756",      // Red
        "TMX": "#72B7B2",      // Teal/Light Blue
        "TTC": "#54A24B", // Green
    };

    dataByProductGroup.forEach((groupTransactions, groupCode) => {
        const groupName = groupTransactions[0]['Tên nhóm hàng'];

        // Tính tổng số đơn hàng duy nhất mà nhóm hàng này xuất hiện
        const uniqueOrdersInGroup = new Set(groupTransactions.map(d => d['Mã đơn hàng']));
        const totalOrdersInGroup = uniqueOrdersInGroup.size;

        if (totalOrdersInGroup === 0) return; // Bỏ qua nhóm không có đơn hàng

        // Group transactions within this group by item to calculate item-specific probability
        const itemsInGroup = d3.rollup(groupTransactions,
            v => ({
                ordersWithItem: new Set(v.map(d => d['Mã đơn hàng'])).size, // Số đơn hàng có mặt hàng này
                totalQuantity: d3.sum(v, d => +d['SL']), // Tổng số lượng bán của mặt hàng này
                itemCode: v[0]['Mã mặt hàng']
            }),
            d => d['Tên mặt hàng']
        );

        let subplotData = [];
        itemsInGroup.forEach((itemData, itemName) => {
            const probability = (itemData.ordersWithItem / totalOrdersInGroup) * 100;
            subplotData.push({
                item: itemName,
                itemCode: itemData.itemCode,
                ordersWithItem: itemData.ordersWithItem,
                totalQuantity: itemData.totalQuantity,
                probability: probability,
                groupCode: groupCode,
                groupName: groupName
            });
        });

        // Sắp xếp dữ liệu trong subplot theo xác suất giảm dần
        subplotData.sort((a, b) => b.probability - a.probability);
        allChartData.push({ groupCode, groupName, data: subplotData });
    });

    // Sắp xếp các nhóm hàng để thứ tự hiển thị giống tableau (vd: BOT, SET, THO, TMX, TTC)
    const orderedGroupCodes = ["BOT", "SET", "THO", "TMX", "TTC"];
    allChartData.sort((a, b) => orderedGroupCodes.indexOf(a.groupCode) - orderedGroupCodes.indexOf(b.groupCode));

    // 4. Định nghĩa hàm render cho từng subplot
    allChartData.forEach(groupChart => {
        const { groupCode, groupName, data: subplotData } = groupChart;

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
        // Max probability của riêng subplot đó (thêm 10% để đảm bảo không gian)
        const maxProb = d3.max(subplotData, d => d.probability);
        const xDomainMax = maxProb ? maxProb * 1.1 : 100; // Tránh lỗi nếu maxProb là 0 hoặc undefined

        const xSubplot = d3.scaleLinear()
            .domain([0, xDomainMax])
            .range([0, subplotWidth]);

        const ySubplot = d3.scaleBand()
            .domain(subplotData.map(d => `[${d.itemCode}] ${d.item}`))
            .range([0, subplotHeight])
            .paddingInner(0.1);

        // 5. Tạo Tooltip
        const tooltip = d3.select("body").select(".d3-tooltip");

        // Vẽ trục X cho subplot
        subplotSvg.append("g")
            .attr("class", "x-axis axis")
            .attr("transform", `translate(0,${subplotHeight})`)
            .call(d3.axisBottom(xSubplot)
                  .tickSizeOuter(0)
                  .tickFormat(d => d + "%")
                  .ticks(5) // Số lượng ticks hợp lý
            );
        
        // Vẽ trục Y cho subplot
        subplotSvg.append("g")
            .attr("class", "y-axis axis")
            .call(d3.axisLeft(ySubplot).tickSizeOuter(0));

        // 6. Vẽ các cột và label cho subplot
        subplotSvg.selectAll(".bar")
            .data(subplotData)
            .enter()
            .append("rect")
            .attr("class", "bar")
            .attr("x", 0)
            .attr("y", d => ySubplot(`[${d.itemCode}] ${d.item}`))
            .attr("width", d => xSubplot(d.probability))
            .attr("height", ySubplot.bandwidth())
            // === Lấy màu cho từng mặt hàng ===
            .attr("fill", d => itemColorMap[d.itemCode] || groupColorScheme[d.groupCode] || "#999999")
            .on("mouseover", function(event, d) {
                d3.select(this).attr("opacity", 0.7);
                tooltip.transition().duration(200).style("opacity", .9);
                tooltip.html(`
                    <b>Mặt hàng:</b> [${d.itemCode}] ${d.item}<br>
                    <b>Nhóm hàng:</b> [${d.groupCode}] ${d.groupName}<br>
                    <b>SL Đơn Bán:</b> ${d3.format(",.0f")(d.ordersWithItem)}<br>
                    <b>Xác suất Bán / Nhóm hàng:</b> ${d3.format(".1f")(d.probability)}%
                `)
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 28) + "px");
            })
            .on("mouseout", function(event, d) {
                d3.select(this).attr("opacity", 1);
                tooltip.transition().duration(500).style("opacity", 0);
            });

        // Labels trên cột
        subplotSvg.selectAll(".bar-label")
            .data(subplotData)
            .enter()
            .append("text")
            .attr("class", "bar-label")
            .attr("x", d => xSubplot(d.probability) + 5)
            .attr("y", d => ySubplot(`[${d.itemCode}] ${d.item}`) + ySubplot.bandwidth() / 2 + 3)
            .text(d => d3.format(".1f")(d.probability) + "%")
            .attr("font-size", "11px")
            .attr("fill", "#333");
    });
}