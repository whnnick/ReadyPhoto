import { version } from './bridge.js'

// Embedded so clients never need network access to display the server icon.
const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" fill="none">
  <rect x="36" y="36" width="440" height="440" rx="112" fill="#F6F7F2" stroke="#D9DED2" stroke-width="8"/>
  <rect x="98" y="132" width="316" height="248" rx="48" fill="#FFFFFF" stroke="#D9DED2" stroke-width="10"/>
  <clipPath id="photo"><rect x="122" y="156" width="268" height="200" rx="27"/></clipPath>
  <g clip-path="url(#photo)">
    <path fill="#E6F0E8" d="M122 156H390V356H122Z"/>
    <path fill="#ADC7AD" d="M175 356L298 202Q307 191 317 203L390 287V356Z"/>
    <path fill="#5E7F64" d="M122 294L201 213Q211 203 222 215L347 356H122Z"/>
    <path fill="#284E40" d="M122 348Q162 304 249 291Q333 278 390 235V356H122Z"/>
  </g>
  <path d="M302 338L342 378L428 274" stroke="#F6F7F2" stroke-width="56" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M302 338L342 378L428 274" stroke="#2F8F5B" stroke-width="30" stroke-linejoin="round" stroke-linecap="round"/>
</svg>`

export const serverInfo = {
  name:'readyphoto', title:'ReadyPhoto', version,
  icons:[{src:'data:image/svg+xml;base64,'+Buffer.from(logo).toString('base64'),mimeType:'image/svg+xml',sizes:['any']}]
}
