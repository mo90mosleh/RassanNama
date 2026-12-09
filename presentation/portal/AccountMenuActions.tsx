import {Files,KeyRound,LogOut} from 'lucide-react';
import {signOut} from './auth';
import {config} from './api';
import {errorMessage,go,Link} from './ui';

export function AccountMenuActions({authenticated}:{authenticated:boolean}){
  return <>
    <Link to="/documents" className="account-menu-action"><Files size={17}/>مستندات</Link>
    {authenticated&&config.authEnabled&&<>
      <Link to="/account/password" className="account-menu-action"><KeyRound size={17}/>تغییر رمز عبور</Link>
      <button type="button" className="text-button account-menu-action" onClick={()=>{
        void signOut().then(()=>go('/login')).catch(error=>alert(errorMessage(error)));
      }}><LogOut size={17}/>خروج از حساب</button>
    </>}
  </>;
}
