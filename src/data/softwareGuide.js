// Reference specs, mid-2026. Prices are rough guides for a first conversation, not quotes.
export const SOFTWARE_DB = {
  cloud: {
    title: "Cloud Infrastructure (AWS / Azure)",
    categories: [
      {
        id: 'aws_ec2',
        label: 'AWS EC2 & Serverless',
        desc: 'การแนะนำบริการประมวลผลบนคลาวด์สำหรับองค์กร',
        specs: {
          compute: 'Graviton 4 (ARM) ให้ความคุ้มค่าสูงสุดสำหรับ Web/App Server',
          storage: 'EBS gp3 (มาตรฐาน) หรือ io2 สำหรับ Database',
          scaling: 'Auto Scaling Groups + Application Load Balancer',
          cost_optimization: 'Savings Plans 1-3 ปี (ลดต้นทุนสูงสุด 72%)'
        },
        proTip: 'ในปี 2026 การใช้ชิป ARM อย่าง AWS Graviton 4 ได้รับความนิยมสูงมาก เพราะประหยัดค่าใช้จ่ายกว่า x86 ถึง 30% โดยประสิทธิภาพดีกว่า แนะนำให้ลูกค้า Migrate ถ้าแอปพลิเคชันรองรับ'
      },
      {
        id: 'azure_hybrid',
        label: 'Azure Hybrid Cloud',
        desc: 'สำหรับองค์กรที่ใช้ Microsoft Environment เป็นหลัก',
        specs: {
          compute: 'Azure Virtual Machines (D-series v5)',
          identity: 'Entra ID (ชื่อเดิม Azure AD) P1/P2',
          hybrid: 'Azure Arc สำหรับจัดการ On-Premise',
          benefits: 'Azure Hybrid Benefit (นำ License Windows Server On-prem มาใช้ลดราคาคลาวด์)'
        },
        proTip: 'ลูกค้าที่ต่อ SA (Software Assurance) ของ Windows Server อยู่แล้ว สามารถใช้สิทธิ์ Hybrid Benefit ลดค่าเช่า VM บน Azure ได้เกือบครึ่ง! เป็นจุดขายสำคัญสำหรับลูกค้า Enterprise'
      }
    ]
  },
  cybersecurity: {
    title: "Cybersecurity (EDR & ZTNA)",
    categories: [
      {
        id: 'edr',
        label: 'Endpoint Detection & Response (EDR)',
        desc: 'ระบบป้องกันไวรัสและภัยคุกคามยุคใหม่ระดับ Endpoint',
        specs: {
          technology: 'AI Behavior-Based Analysis (ไม่ใช่แค่สแกน Signature)',
          features: 'Automated Remediation, Network Isolation',
          recommendation: 'CrowdStrike Falcon, SentinelOne Singularity',
          budget: '฿1,500 - ฿3,500 / เครื่อง / ปี'
        },
        proTip: 'ในปี 2026 Anti-Virus แบบดั้งเดิม (Signature-based) ป้องกัน Ransomware รุ่นใหม่ไม่ได้แล้ว ต้องขายโซลูชันที่เป็น EDR/XDR เท่านั้น ซึ่งจะใช้ AI ตรวจจับพฤติกรรมผิดปกติและตัดการเชื่อมต่ออัตโนมัติ'
      },
      {
        id: 'zero_trust',
        label: 'Zero Trust Network Access (ZTNA)',
        desc: 'ทดแทน VPN แบบเก่า เพิ่มความปลอดภัยในการ Work from Anywhere',
        specs: {
          concept: 'Never Trust, Always Verify',
          features: 'Identity-based Access, Device Posture Check',
          recommendation: 'Zscaler ZPA, Cloudflare Access, FortiSASE',
          deployment: 'Agent-based หรือ Clientless'
        },
        proTip: 'VPN ถือเป็นช่องโหว่ยอดฮิตของการถูกแฮ็ก ZTNA จะไม่เปิดให้ User เห็นเน็ตเวิร์กทั้งวง แต่จะเจาะจงให้เข้าถึงเฉพาะแอปพลิเคชันที่ได้รับสิทธิ์เท่านั้น'
      }
    ]
  },
  backup: {
    title: "Data Backup & Recovery",
    categories: [
      {
        id: 'enterprise_backup',
        label: 'Enterprise Backup & Replication',
        desc: 'ระบบสำรองข้อมูลสำหรับ Virtual Machine และ Physical Server',
        specs: {
          strategy: 'กฎ 3-2-1-1-0 (3 Copies, 2 Media, 1 Offsite, 1 Air-gapped/Immutable, 0 Errors)',
          features: 'Instant VM Recovery, Continuous Data Protection (CDP)',
          recommendation: 'Veeam Backup & Replication, Nakivo',
          storage_target: 'NAS On-premise + Cloud S3 (Wasabi / AWS S3)'
        },
        proTip: 'สิ่งสำคัญที่สุดในการนำเสนอ Backup คือฟีเจอร์ "Immutable Storage (เขียนทับ/ลบไม่ได้)" ป้องกันกรณีแฮ็กเกอร์ได้สิทธิ์ Admin แล้วพยายามเข้าไปลบไฟล์ Backup ทิ้ง'
      },
      {
        id: 'm365_backup',
        label: 'Microsoft 365 / Workspace Backup',
        desc: 'สำรองข้อมูล Cloud-to-Cloud สำหรับอีเมลและไดรฟ์',
        specs: {
          coverage: 'Exchange Online, SharePoint, OneDrive, Teams',
          retention: 'Unlimited Retention (ขึ้นอยู่กับ Plan)',
          recommendation: 'Veeam Backup for M365, Acronis Cyber Protect',
          budget: '฿800 - ฿1,500 / User / ปี'
        },
        proTip: 'ลูกค้ามักเข้าใจผิดว่า Microsoft สำรองข้อมูลให้ตลอดกาล แต่จริงๆ นโยบาย Shared Responsibility ระบุว่าลูกค้าต้องดูแล Data เอง แนะนำให้ขายแนบไปกับทุกดีล M365'
      }
    ]
  },
  virtualization: {
    title: "Virtualization (VM & HCI)",
    categories: [
      {
        id: 'hypervisor',
        label: 'Enterprise Hypervisor',
        desc: 'ระบบปฏิบัติการสำหรับแบ่งทรัพยากรเซิร์ฟเวอร์',
        specs: {
          options: 'Proxmox VE, Microsoft Hyper-V, VMware vSphere',
          features: 'Live Migration, High Availability (HA), Distributed Switch',
          storage: 'vSAN หรือ Ceph (สำหรับ HCI)'
        },
        proTip: 'หลังจากดีล Broadcom ซื้อ VMware ทำให้ไลเซนส์แพงขึ้นหลายเท่าตัว ในปี 2026 ลูกค้า SMB/Mid-Market นิยมย้าย (Migrate) ไประบบ Open-Source อย่าง Proxmox VE มากขึ้น ถือเป็นโอกาสทองในการขาย Service ติดตั้งและย้ายระบบ'
      }
    ]
  }
};
