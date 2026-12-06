import { Edit, SimpleForm, TextInput, required, email } from "react-admin";
import type { User } from "../types";
import { useTranslation } from 'react-i18next'

const UserEdit = () => {
  const { t } = useTranslation()
  return (
    <Edit<User> title={t('editUser', 'Edit User')}>
      <SimpleForm>
        <TextInput readOnly source="id" />
        <TextInput source="name" validate={required()} />
        <TextInput source="email" validate={[required(), email()]} />
      </SimpleForm>
    </Edit>
  );
};

export default UserEdit;
