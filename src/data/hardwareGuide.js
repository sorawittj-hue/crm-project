// Reference specs, mid-2026. Prices are rough guides for a first conversation, not quotes.
export const HARDWARE_DB = {
  laptop: {
    title: "Laptops & Workstations (AI PCs)",
    categories: [
      {
        id: 'office',
        ict: 'notebook',
        label: 'General Office & Executive',
        desc: 'เน้นแบตเตอรี่อึด น้ำหนักเบา สำหรับงานเอกสารและประชุมออนไลน์',
        specs: {
          cpu: 'Intel Core Ultra 5/7 (Series 3) หรือ Snapdragon X Elite (v2)',
          ram: '16GB - 32GB LPCAMM2',
          storage: '512GB - 1TB PCIe 4.0 NVMe',
          display: '14" FHD+ หรือ 2.8K OLED (90Hz+)',
          budget: '฿30,000 - ฿45,000'
        },
        proTip: 'ปี 2026 ระบบ Windows AI Copilot กินแรมเพิ่มขึ้น แนะนำให้เริ่มที่ 16GB LPCAMM2 เพื่อความลื่นไหลและประหยัดพลังงานมากกว่า SO-DIMM'
      },
      {
        id: 'creator',
        ict: 'notebook',
        label: 'Content Creator / Video Editing',
        desc: 'งานตัดต่อวิดีโอ 4K+, กราฟิก 3D และเรนเดอร์',
        specs: {
          cpu: 'Apple M5 Pro/Max หรือ AMD Ryzen AI 9 HX 370',
          ram: '32GB - 64GB LPDDR5x-7500',
          storage: '2TB PCIe 5.0 NVMe SSD',
          gpu: 'NVIDIA RTX 5070 (Blackwell) 12GB VRAM',
          display: '16" 3.2K/4K Mini-LED หรือ OLED (120Hz)',
          budget: '฿70,000 - ฿130,000'
        },
        proTip: 'ชิปกราฟิก RTX 50-series (Blackwell) ให้ประสิทธิภาพสูงกว่ารุ่นเก่า 30% และมี VRAM เพียงพอสำหรับการรัน Local AI Model บนเครื่อง'
      },
      {
        id: 'cad',
        ict: 'desktop',
        label: 'CAD, Engineering & Data Science',
        desc: 'โปรแกรม AutoCAD, SolidWorks, การเทรน ML ขนาดเล็ก',
        specs: {
          cpu: 'Intel Core i9 (15th/16th Gen HX) หรือ AMD Ryzen 9 9900HX',
          ram: '64GB DDR5-6400 (รองรับ ECC)',
          storage: '2TB PCIe 5.0 NVMe (SED Security)',
          gpu: 'NVIDIA RTX 3000 / 4000 Ada Generation',
          display: '16" UHD+ IPS (Anti-glare, ISV Certified)',
          budget: '฿90,000 - ฿180,000+'
        },
        proTip: 'กลุ่มงานวิศวกรรมยังจำเป็นต้องใช้การ์ดจอฝั่ง Workstation (Ada Generation) เพื่อให้ได้ ISV Certification การันตีความเสถียรในการเรนเดอร์พาร์ทนับหมื่นชิ้น'
      }
    ]
  },
  server: {
    title: "Enterprise Servers & Datacenter",
    categories: [
      {
        id: 'virtualization',
        ict: 'server',
        label: 'Virtualization & HCI Node',
        desc: 'รองรับ VMware, Proxmox, Nutanix Clusters',
        specs: {
          form_factor: '1U / 2U Rack Server (Dual Socket)',
          cpu: '2x AMD EPYC 9005 (Turin) หรือ Intel Xeon 6 (Granite Rapids)',
          ram: '384GB - 768GB DDR5-6400 ECC RDIMM',
          storage: '4x - 8x 3.84TB E3.S NVMe SSDs',
          network: '2x 25/100GbE SFP28/QSFP28',
          budget: '฿500,000 - ฿1,000,000+'
        },
        proTip: 'ฟอร์มแฟคเตอร์ E3.S NVMe เป็นมาตรฐานใหม่แทนที่ U.2 ในปี 2026 ระบายความร้อนดีกว่า และดึงประสิทธิภาพ PCIe 5.0 ได้เต็มที่'
      },
      {
        id: 'ai_training',
        ict: 'server',
        label: 'AI Training & Big Data Node',
        desc: 'เซิร์ฟเวอร์เฉพาะทางสำหรับฝึกสอน AI องค์กร และประมวลผลข้อมูลมหาศาล',
        specs: {
          form_factor: '4U / 8U GPU Server',
          cpu: '2x High-Frequency Intel Xeon 6 หรือ AMD EPYC 9005',
          ram: '1TB - 2TB DDR5-6400 ECC',
          storage: '8x 7.68TB E3.S NVMe PCIe 5.0',
          gpu: '4x ถึง 8x NVIDIA H200 หรือ B100 Tensor Core GPUs',
          network: '4x 400GbE OSFP (NVIDIA Quantum-2 InfiniBand)',
          budget: '฿3,500,000 - ฿10,000,000+'
        },
        proTip: 'ชิป B100 (Blackwell) ให้ประสิทธิภาพเทรน AI สูงกว่า H100 อย่างก้าวกระโดด ควรเตรียมเรื่องระบบหล่อเย็น (Liquid Cooling) ไว้ล่วงหน้าหากดาต้าเซ็นเตอร์รองรับไหว'
      },
      {
        id: 'smb',
        ict: 'server',
        label: 'SMB File & Print / Edge Server',
        desc: 'สำหรับออฟฟิศสาขา หรือธุรกิจขนาดเล็ก',
        specs: {
          form_factor: '1U Rack หรือ Tower',
          cpu: 'Intel Xeon E-2400 (Gen 2) หรือ AMD EPYC 4004',
          ram: '64GB DDR5 ECC',
          storage: '2x 1.92TB Enterprise NVMe (RAID 1)',
          network: '2x 10GbE BASE-T หรือ 25GbE',
          budget: '฿100,000 - ฿180,000'
        },
        proTip: 'ในปัจจุบัน SSD แบบ NVMe ราคาลงมาใกล้เคียงกับ SATA มากแล้ว ไม่มีเหตุผลที่จะใช้ฮาร์ดดิสก์จานหมุนอีกต่อไปยกเว้นจะเป็น Cold Storage'
      }
    ]
  },
  network: {
    title: "Networking (Wi-Fi 7 & Multi-Gig)",
    categories: [
      {
        id: 'ap',
        ict: 'ap',
        label: 'Wi-Fi 7 Access Points',
        desc: 'กระจายสัญญาณความเร็วสูง ทะลุทะลวง รองรับคนหนาแน่น',
        specs: {
          class: 'Wi-Fi 7 (Tri-Band 2.4/5/6GHz)',
          throughput: 'BE11000 - BE22000 (Aggregate)',
          uplink: '1x 2.5GbE / 5GbE / 10GbE PoE++ (802.3bt)',
          features: 'Multi-Link Operation (MLO), 320MHz Channels',
          recommendation: 'Aruba 700 Series, Cisco Catalyst CW9100, UniFi U7 Enterprise',
          budget: '฿20,000 - ฿50,000 / ยูนิต'
        },
        proTip: 'Wi-Fi 7 บังคับใช้ช่องสัญญาณ 320MHz ในย่าน 6GHz และ MLO จะรวมความเร็วหลายคลื่นเข้าด้วยกัน ทำให้อุปกรณ์ Client ได้สปีดทะลุ 2-3 Gbps ได้สบายๆ'
      },
      {
        id: 'switch_access',
        ict: 'switch',
        label: 'Multi-Gig Access / Edge Switch',
        desc: 'เชื่อมต่อพนักงานและจุดกระจายสัญญาณไร้สาย',
        specs: {
          ports: '24/48x 2.5GbE / 5GbE / 10GbE',
          uplink: '4x 25GbE / 50GbE SFP28/56',
          poe: 'PoE++ (60W-90W) งบพลังงานรวม 1440W+',
          management: 'L2+ หรือ L3, Cloud-managed',
          recommendation: 'Aruba CX 6300M, Cisco Catalyst 9300X, UniFi Pro Max 48 PoE',
          budget: '฿80,000 - ฿250,000 / ยูนิต'
        },
        proTip: 'พอร์ต 1Gbps เดิม (Gigabit) คอขวดแน่นอนสำหรับ Wi-Fi 7 Switch ยุคปี 2026 ต้องยืนพื้นพอร์ตลูกข่ายที่ 2.5GbE เป็นขั้นต่ำสุด'
      },
      {
        id: 'firewall',
        ict: 'firewall',
        label: 'Next-Gen Firewall (NGFW)',
        desc: 'รักษาความปลอดภัยเกตเวย์ ป้องกัน Ransomware และ AI Threats',
        specs: {
          throughput: 'Threat Protection 5Gbps+',
          interfaces: '4x 10/25GbE SFP28, 8x 2.5GbE RJ45',
          features: 'AI-Powered Deep Packet Inspection, Zero Trust Network Access (ZTNA)',
          recommendation: 'FortiGate 90G/120G, Palo Alto PA-400 Series',
          budget: '฿150,000 - ฿400,000+ (รวม License)'
        },
        proTip: 'ไฟร์วอลล์ยุคใหม่นำ AI มาใช้ตรวจจับพฤติกรรมผิดปกติแบบ Zero-day และทำงานควบคู่กับ ZTNA ทดแทน VPN แบบดั้งเดิมที่เสี่ยงต่อการถูกเจาะระบบ'
      }
    ]
  }
};
