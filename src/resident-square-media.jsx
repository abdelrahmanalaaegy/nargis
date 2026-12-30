import React,{forwardRef} from 'react';

export const ResidentSquareMedia=forwardRef(function ResidentSquareMedia({className='',children,...props},ref){
 return <span ref={ref} className={['resident-square-media',className].filter(Boolean).join(' ')} {...props}>{children}</span>;
});
