export function compactImportantPlaceAdminRow(row){
 if(!row||typeof row!=='object'||Array.isArray(row))throw new TypeError('A saved place row is required.');
 const compact={...row,has_image:typeof row.image_data_url==='string'&&row.image_data_url.startsWith('data:image/')?true:!!row.has_image};
 delete compact.image_data_url;
 return compact;
}
