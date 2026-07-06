// 阿里云短信发送（MVP 阶段可用 console.log 模拟）

interface SmsParams {
  phone: string;
  score: number;
  reportUrl: string;
}

export async function sendSms(params: SmsParams): Promise<{ success: boolean; message: string }> {
  const { phone, score, reportUrl } = params;

  const accessKeyId = process.env.ALIYUN_ACCESS_KEY_ID;
  const accessKeySecret = process.env.ALIYUN_ACCESS_KEY_SECRET;
  const signName = process.env.ALIYUN_SMS_SIGN_NAME;
  const templateCode = process.env.ALIYUN_SMS_TEMPLATE_CODE;

  // 如果没配置阿里云，用 console 模拟
  if (!accessKeyId || !accessKeySecret) {
    console.log('=== 模拟短信发送 ===');
    console.log(`手机号: ${phone}`);
    console.log(`内容: 您的择偶报告已生成，颜值得分 ${score} 分，查看详情：${reportUrl}`);
    console.log('===================');
    return { success: true, message: '模拟发送成功（未配置阿里云短信）' };
  }

  // 阿里云短信 API 调用
  try {
    const timestamp = new Date().toISOString().replace(/\.\d{3}Z/, 'Z');
    const nonce = Math.random().toString(36).slice(2);
    
    const queryParams: Record<string, string> = {
      AccessKeyId: accessKeyId,
      Action: 'SendSms',
      Format: 'JSON',
      PhoneNumbers: phone,
      RegionId: 'cn-hangzhou',
      SignName: signName || '颜值测评',
      SignatureMethod: 'HMAC-SHA1',
      SignatureNonce: nonce,
      SignatureVersion: '1.0',
      TemplateCode: templateCode || 'SMS_000000',
      TemplateParam: JSON.stringify({ score: String(score), url: reportUrl }),
      Timestamp: timestamp,
      Version: '2017-05-25',
    };

    // 签名
    const sortedKeys = Object.keys(queryParams).sort();
    const canonicalized = sortedKeys
      .map(k => `${encodeURIComponent(k)}=${encodeURIComponent(queryParams[k])}`)
      .join('&');
    
    const stringToSign = `GET&${encodeURIComponent('/')}&${encodeURIComponent(canonicalized)}`;
    
    // 使用 Web Crypto API（兼容 Cloudflare edge runtime）
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(accessKeySecret + '&'),
      { name: 'HMAC', hash: 'SHA-1' },
      false,
      ['sign']
    );
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(stringToSign));
    const signature = btoa(String.fromCharCode(...new Uint8Array(signatureBuffer)));
    
    queryParams.Signature = signature;

    const url = 'https://dysmsapi.aliyuncs.com/?' + Object.entries(queryParams)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');

    const response = await fetch(url);
    const result = await response.json();

    if (result.Code === 'OK') {
      return { success: true, message: '短信发送成功' };
    } else {
      console.error('短信发送失败:', result);
      return { success: false, message: result.Message || '短信发送失败' };
    }
  } catch (error) {
    console.error('短信发送异常:', error);
    return { success: false, message: '短信服务异常' };
  }
}
